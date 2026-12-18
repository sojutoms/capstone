// controllers/modelController.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const axios = require("axios");
const Product = require("../models/Product");
const { catalogModelPath, withCatalogModel } = require("../utils/catalogModels");
const { createMultiviewTask, pollTaskUntilDone, getTask } = require("../utils/tripo3d");
const { renderAndUploadTurntable } = require("../utils/turntableRenderer");

const GLB_CACHE_DIR = path.join(os.tmpdir(), "goodsoles-glb-cache");
const inFlightDownloads = new Map();

const downloadToFile = async (url, destPath) => {
  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  const tmpPath = `${destPath}.${Date.now()}.tmp`;
  const response = await axios.get(url, { responseType: "stream", timeout: 120000 });
  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(tmpPath);
    response.data.pipe(writer);
    writer.on("finish", resolve);
    writer.on("error", reject);
    response.data.on("error", reject);
  });
  await fs.promises.rename(tmpPath, destPath);
};

// ─── Background pipeline: Tripo3D generation → render turntable frames ────────
// Note: we deliberately don't re-host the GLB permanently — Cloudinary's plan
// on this account caps raw files at 10MB and shoe GLBs regularly run 20-40MB+.
// Nothing downstream (the 360 viewer, the AR overlay) actually consumes the
// raw GLB — only the rendered frame images, which are small and permanent on
// Cloudinary. We render straight from Tripo3D's own model URL and store that
// URL as a best-effort reference (it will eventually expire).
// Uses targeted updateOne writes (not findOne + save) throughout, because this
// pipeline runs for minutes across multiple awaited steps (task creation,
// Tripo3D polling, turntable rendering). A document held in memory that long
// goes stale the moment anything else touches the same product (an admin
// edit, a stock decrement from an order) — save() then throws a VersionError
// and the whole run gets marked "failed", discarding already-rendered frames.
// updateOne bypasses document versioning and only ever touches the model3d.*
// paths, so unrelated concurrent writes can't collide with it.
// `createTask` is an async () => taskId thunk — the caller decides whether
// that's a multiview_to_model task (admin-curated 4 angles) or an
// image_to_model task (single trusted photo, see productController.js's
// auto-generate-on-add), so this pipeline stays agnostic to which.
const runGenerationPipeline = async (productId, createTask) => {
  try {
    const taskId = await createTask();
    await Product.updateOne({ id: productId }, { $set: { "model3d.taskId": taskId } });

    const tripoModelUrl = await pollTaskUntilDone(taskId);

    await Product.updateOne(
      { id: productId },
      { $set: { "model3d.glbUrl": tripoModelUrl, "model3d.status": "rendering" } }
    );

    const turntableFrames = await renderAndUploadTurntable(productId, tripoModelUrl);

    await Product.updateOne(
      { id: productId },
      {
        $set: {
          "model3d.turntableFrames": turntableFrames,
          "model3d.status": "ready",
          "model3d.generatedAt": new Date(),
          "model3d.error": "",
        },
      }
    );
  } catch (err) {
    console.error(`3D generation failed for product ${productId}:`, err.message);
    await Product.updateOne(
      { id: productId },
      { $set: { "model3d.status": "failed", "model3d.error": err.message } }
    );
  }
};

// ─── POST /generate-3d-model ────────────────────────────────────────────────
const generateModel = async (req, res) => {
  try {
    const { productId, images } = req.body;
    const product = await Product.findOne({ id: productId });
    if (!product) return res.status(404).json({ success: false, error: "Product not found" });
    if (!product.image) {
      return res.status(400).json({ success: false, error: "Product needs a main image before generating a 3D model" });
    }
    if (product.model3d?.status === "processing" || product.model3d?.status === "rendering") {
      return res.status(409).json({ success: false, error: "A 3D model is already generating for this product" });
    }

    // The admin can hand-pick which 4 photos represent front/left/back/right
    // of the SAME physical shoe — important because a catalog's image +
    // subImages often mix single-shoe and paired-shoe shots, which produces
    // warped geometry if fed to multiview reconstruction as-is. Falls back to
    // the old positional heuristic when no explicit selection is sent.
    const imageSelection = images?.front
      ? { front: images.front, left: images.left || "", back: images.back || "", right: images.right || "" }
      : {
          front: product.image,
          left: product.subImages?.[0] || "",
          back: product.subImages?.[1] || "",
          right: product.subImages?.[2] || "",
        };

    await Product.updateOne(
      { id: productId },
      { $set: { model3d: { status: "processing", taskId: null, glbUrl: "", turntableFrames: [], error: "", generatedAt: null } } }
    );

    // Fire-and-forget — the admin polls /model-status/:productId for progress.
    runGenerationPipeline(productId, () => createMultiviewTask(imageSelection));

    res.json({ success: true, status: "processing" });
  } catch (err) {
    console.error("generateModel error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

// ─── GET /model-status/:productId ───────────────────────────────────────────
const getModelStatus = async (req, res) => {
  try {
    const product = await Product.findOne({ id: Number(req.params.productId) }, "id name category model3d").lean();
    if (!product) return res.status(404).json({ success: false, error: "Product not found" });
    res.json({ success: true, model3d: withCatalogModel(product).model3d });
  } catch (err) {
    console.error("getModelStatus error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

// ─── GET /model-glb/:productId ──────────────────────────────────────────────
// Serves the product's interactive 3D GLB model with CORS headers and a local
// disk cache. Tripo3D's signed CDN URLs expire and don't send CORS headers, so
// browsers/WebViews fetch from here instead; expired URLs are transparently
// refreshed via Tripo3D's GET /task/:taskId using the stored taskId.
const getModelGlb = async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isFinite(productId)) {
      return res.status(400).json({ success: false, error: "Invalid productId" });
    }

    const product = await Product.findOne({ id: productId }, "id name category model3d").lean();
    const localModel = catalogModelPath(product);
    if (localModel) {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Content-Type", "model/gltf-binary");
      return res.sendFile(localModel, { maxAge: "1d" });
    }
    const model3d = product?.model3d;
    if (!model3d || (!model3d.glbUrl && !model3d.taskId)) {
      return res.status(404).json({ success: false, error: "3D model not found for this product" });
    }

    const safeTag = String(model3d.taskId || "default").replace(/[^a-zA-Z0-9_-]/g, "");
    const cachePath = path.join(GLB_CACHE_DIR, `product-${productId}-${safeTag}.glb`);

    if (!fs.existsSync(cachePath)) {
      let job = inFlightDownloads.get(cachePath);
      if (!job) {
        job = (async () => {
          let url = model3d.glbUrl;
          let downloaded = false;

          if (url) {
            try {
              await downloadToFile(url, cachePath);
              downloaded = true;
            } catch (err) {
              const status = err.response?.status;
              if (!model3d.taskId || (status && status !== 403 && status !== 404 && status !== 410)) {
                throw err;
              }
            }
          }

          if (!downloaded && model3d.taskId) {
            const task = await getTask(model3d.taskId);
            const freshUrl =
              task?.output?.pbr_model ||
              task?.output?.model ||
              task?.result?.pbr_model?.url ||
              task?.result?.model?.url;
            if (!freshUrl) throw new Error("Could not resolve fresh 3D model URL from Tripo3D");
            await downloadToFile(freshUrl, cachePath);
            await Product.updateOne({ id: productId }, { $set: { "model3d.glbUrl": freshUrl } }).catch(() => {});
          }
        })().finally(() => {
          inFlightDownloads.delete(cachePath);
        });
        inFlightDownloads.set(cachePath, job);
      }
      await job;
    }

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "model/gltf-binary");
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.sendFile(cachePath);
  } catch (err) {
    console.error("getModelGlb error:", err.message);
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(500).json({
      success: false,
      error: err.message?.includes("TRIPO_API_KEY")
        ? "3D model service is not configured (missing TRIPO_API_KEY on server)"
        : "Could not load 3D model",
    });
  }
};

module.exports = { generateModel, getModelStatus, getModelGlb, runGenerationPipeline };
