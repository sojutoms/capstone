const jwt = require("jsonwebtoken");
const Product = require("../models/Product");
const { withCatalogModel } = require("../utils/catalogModels");
const Users = require("../models/Users");
const Orders = require("../models/Orders");
const { ShoeSequence, Review } = require("../models/index");
const { normalizeSizesToArray } = require("../utils/sizes");
const { getNextSequences, createSkusForProduct } = require("../utils/sku");
const AuditLog = require("../models/AuditLog");
const mongoose = require("mongoose");

const { calculateDiff } = require("../utils/audit");

// Modular Helpers & Migrations
const {
  SIMPLE_CATEGORIES,
  normalizeBrandSlug,
  sanitizeSubCategories,
  sanitizeColorways,
  getNextSkuNumber,
  formatProduct
} = require("../utils/productHelpers");

const {
  fixSizes,
  fixAllSizes,
  migrateSizesWithPrices,
  migrateSkuNumbers
} = require("../utils/migrations");

const { getActiveReservationsMap } = require("../utils/reservations");
const { runGenerationPipeline } = require("./modelController");
const { createImageToModelTask } = require("../utils/tripo3d");

// Auto-starts 3D generation for a just-created product. Uses Tripo3D's
// genuine single-image reconstruction (image_to_model) on just the main
// photo — NOT the 4-photo multiview heuristic the manual "GENERATE 3D
// MODEL" button uses. A catalog's image + subImages often mix single-shoe
// and paired-shoe shots (see Model3DPanel.jsx); blindly combining 4
// positionally-assumed photos into one multiview task produces warped,
// merged geometry when they don't actually agree with each other. A single
// trusted photo can't collide with anything else, so it faithfully
// reproduces whatever that one photo shows — a single shoe or a pair —
// just from one fixed angle rather than a full 360 reconstruction. Needs at
// least a main image — matches Model3DPanel's own `disabled={!image}` guard.
// Fire-and-forget: the admin's add-product response doesn't wait on a
// multi-minute Tripo3D run.
const autoGenerate3DModel = (product) => {
  if (!product.image) return;
  Product.updateOne(
    { id: product.id },
    { $set: { model3d: { status: "processing", taskId: null, glbUrl: "", turntableFrames: [], error: "", generatedAt: null } } }
  )
    .then(() => runGenerationPipeline(product.id, () => createImageToModelTask(product.image)))
    .catch((err) => console.error(`Auto 3D generation kickoff failed for product ${product.id}:`, err.message));
};

const JWT_SECRET = require("../config/jwt");

// ─── Internal Helper: Audit Log ──────────────────────────────────────────────
async function writeAudit(action, req, details = {}) {
  try {
    const admin = req.user || { id: null, email: "system", name: "System" };

    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || req.ip || "";
    const userAgent = req.headers["user-agent"] || "";

    await AuditLog.create({
      action,
      adminId: admin.id || admin.userId,
      adminEmail: admin.email || "",
      adminName: admin.name || "",
      adminRoles: admin.roles || [],
      details,
      ip,
      userAgent,
      timestamp: new Date(),
    });
  } catch (err) {
    console.warn("[AuditLog] write error:", err.message);
  }
}

// ─── GET /allproducts ─────────────────────────────────────────────────────────
const getAllProducts = async (req, res) => {
  const showDeleted = req.query.showDeleted === "true";
  const filter = showDeleted ? {} : { isDeleted: { $ne: true } };

  try {
    const products = await Product.find(filter).lean();
    const reservedMap = await getActiveReservationsMap();

    // Identify top sellers per brand for badges
    const brandGroups = {};
    products.forEach((p) => {
      const groupKey = p.brand || p.category || "unknown";
      if (!brandGroups[groupKey]) brandGroups[groupKey] = [];
      brandGroups[groupKey].push(p);
    });

    const topSellerIds = new Set();
    for (const group of Object.values(brandGroups)) {
      const top = group.reduce((max, p) => (p.salesCount > (max.salesCount || 0) ? p : max), group[0] || {});
      if (top && top.id !== undefined) topSellerIds.add(String(top.id));
    }

    const productsWithFlags = products.map((p) => formatProduct(p, topSellerIds, reservedMap));
    res.send(productsWithFlags);
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

// ─── POST /addproduct ─────────────────────────────────────────────────────────
const addProduct = async (req, res) => {
  try {
    const incoming = req.body || {};
    const category = (incoming.category || "").toString().toLowerCase().trim();
    const brand = normalizeBrandSlug(incoming.brand);

    // Auth context
    let adminEmail = null;
    try {
      const token = req.header("auth-token") || "";
      const payload = jwt.verify(token, JWT_SECRET);
      adminEmail = payload.email;
    } catch { }

    const last = await Product.findOne({}).sort({ id: -1 }).lean();
    const id = last && last.id ? last.id + 1 : 1;
    const skuNumber = await getNextSkuNumber();
    const colorways = sanitizeColorways(incoming.colorways);

    // Simple categories
    if (SIMPLE_CATEGORIES.includes(category)) {
      if (!Number.isInteger(Number(incoming.stock))) {
        return res.status(400).json({ success: false, error: "Stock must be a whole number." });
      }
      const stock = parseInt(incoming.stock, 10);
      const price = parseFloat(incoming.price);

      if (isNaN(stock) || stock <= 0 || isNaN(price) || price < 0) {
        return res.status(400).json({ success: false, error: "Invalid stock or price." });
      }

      const productDoc = new Product({
        id, skuNumber, category, brand: "", colorways,
        name: incoming.name || "",
        image: incoming.image || "",
        subImages: incoming.subImages || [],
        description: incoming.description || "",
        price, stock, sizes: [],
        featured: incoming.featured || false,
      });

      await productDoc.save();

      // Create SKUs
      const seqRange = await getNextSequences(stock);
      const inserts = Array.from({ length: stock }).map((_, i) => ({
        sequenceNumber: seqRange.start + i,
        productId: productDoc.id,
        skuNumber,
        productRef: productDoc.id,
        productName: productDoc.name,
        productImage: productDoc.image || "",
        productPrice: price,
        category,
        brand: "",
        size: "—",
        status: "available",
        addedDate: new Date(),
        consignedBy: adminEmail,
      }));
      await ShoeSequence.insertMany(inserts);

      autoGenerate3DModel(productDoc);
      writeAudit("product_add", req, { productId: productDoc.id, skuNumber, category });
      return res.json({ success: true, id: productDoc.id, skuNumber });
    }

    // Shoe category
    const subCategories = sanitizeSubCategories(incoming.subCategories);
    const sizesArray = normalizeSizesToArray(incoming.sizes || {});
    const totalStock = sizesArray.reduce((sum, s) => sum + Math.floor(Number(s.quantity || 0)), 0);

    if (totalStock <= 0) return res.status(400).json({ success: false, error: "Stock required." });

    const product = new Product({
      id, skuNumber, category, brand, subCategories, colorways,
      name: incoming.name || "",
      image: incoming.image || "",
      subImages: incoming.subImages || [],
      description: incoming.description || "",
      sizes: sizesArray,
      stock: totalStock,
      available: true,
      featured: incoming.featured || false,
    });

    // Optional per-product AR try-on effect (shoe category only) — filename
    // from POST /admin/upload-ar-effect, already sitting in
    // backend/public/artryon/effects/. Falls back to the shared demo effect
    // on mobile when not set.
    if (incoming.deeparEffect) {
      product.model3d.deeparEffect = String(incoming.deeparEffect).trim();
    }

    await product.save();
    await createSkusForProduct(product.id, { sizesOverride: sizesArray, consignedBy: adminEmail });

    autoGenerate3DModel(product);
    writeAudit("product_add", req, { productId: product.id, skuNumber, category, brand });
    return res.json({ success: true, id: product.id, skuNumber });

  } catch (err) {
    console.error("Add product error:", err);
    res.status(500).json({ success: false, error: "Server error", details: err.message });
  }
};

// ─── POST /editproduct ────────────────────────────────────────────────────────
const editProduct = async (req, res) => {
  try {
    const { id } = req.body;
    const product = await Product.findOne({ id: Number(id) });
    if (!product) return res.status(404).json({ success: false, error: "Not found" });

    const oldSnapshot = product.toObject();

    // Update basic fields
    const fields = ["name", "image", "subImages", "category", "description", "featured", "isNew", "isTopSellerInBrand", "price"];
    fields.forEach(f => { if (req.body[f] !== undefined) product[f] = req.body[f]; });

    if (req.body.brand !== undefined) product.brand = normalizeBrandSlug(req.body.brand);
    if (req.body.colorways !== undefined) product.colorways = sanitizeColorways(req.body.colorways);

    // Optional per-product AR try-on effect — filename from
    // POST /admin/upload-ar-effect, or "" to clear back to the shared demo
    // effect (see addProduct / ARTryOnScreen.jsx for the read side).
    if (req.body.deeparEffect !== undefined) {
      product.model3d.deeparEffect = req.body.deeparEffect ? String(req.body.deeparEffect).trim() : null;
    }

    // Size handling
    if (req.body.sizes) {
      product.sizes = normalizeSizesToArray(req.body.sizes);
      product.stock = product.sizes.reduce((acc, curr) => acc + Math.floor(Number(curr.quantity || 0)), 0);
      product.available = product.stock > 0;
    }

    await product.save();

    // Calculate diff for audit
    const diff = calculateDiff(oldSnapshot, product.toObject());

    // Sync sequences
    await ShoeSequence.updateMany(
      { $or: [{ productRef: product.id }, { productId: product.id }] },
      { $set: { productName: product.name, productImage: product.image, brand: product.brand, skuNumber: product.skuNumber } }
    );

    writeAudit("product_edit", req, { productId: product.id, name: product.name, changes: diff });
    return res.json({ success: true, updated: product });

  } catch (err) {
    console.error("Edit product error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

// ─── Other Actions ────────────────────────────────────────────────────────────
// Order statuses that mean the product is still "in flight" for a customer —
// removing it while any of these exist would orphan an order mid-fulfilment.
const ACTIVE_ORDER_STATUSES = [
  "pending", "confirmed", "processing", "shipping", "shipped", "delivered", "refund_requested",
];

const removeProduct = async (req, res) => {
  const { id, confirmName } = req.body || {};
  try {
    // 1. A valid numeric product id is required.
    const numericId = Number(id);
    if (id === undefined || id === null || id === "" || !Number.isInteger(numericId) || numericId <= 0)
      return res.status(400).json({ success: false, error: "A valid product ID is required." });

    // 2. The product must exist.
    const product = await Product.findOne({ id: numericId });
    if (!product) return res.status(404).json({ success: false, error: "Product not found." });

    // 3. It must not already be removed.
    if (product.isDeleted)
      return res.status(409).json({ success: false, error: "This product has already been removed." });

    // 4. The admin must re-type the product name to confirm (guards against
    //    accidental clicks and stale/forged requests for the wrong product).
    const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!confirmName || norm(confirmName) !== norm(product.name))
      return res.status(400).json({ success: false, error: "Confirmation name does not match the product name." });

    // 5. Base products can't be removed while they still have live colorways.
    const liveColorways = await Product.countDocuments({ parentId: numericId, isDeleted: { $ne: true } });
    if (liveColorways > 0)
      return res.status(409).json({
        success: false,
        error: `This product still has ${liveColorways} active colorway(s). Remove the colorways first.`,
      });

    // 6. Block removal while any active (unfinished) order contains it.
    const activeOrders = await Orders.countDocuments({
      status: { $in: ACTIVE_ORDER_STATUSES },
      "items.id": numericId,
    });
    if (activeOrders > 0)
      return res.status(409).json({
        success: false,
        error: `This product is in ${activeOrders} active order(s). Complete or cancel those orders before removing it.`,
      });

    const result = await Product.updateOne({ id: numericId, isDeleted: { $ne: true } }, { $set: { isDeleted: true } });
    if (!result.modifiedCount)
      return res.status(409).json({ success: false, error: "Product could not be removed (it may have just been removed)." });

    writeAudit("product_delete", req, { id: numericId, name: product.name });
    res.json({ success: true, message: "Product removed" });
  } catch (err) {
    console.error("Remove product error:", err);
    res.status(500).json({ success: false, error: "Failed to remove product." });
  }
};

const restoreProduct = async (req, res) => {
  const { id } = req.body;
  try {
    await Product.updateOne({ id }, { $set: { isDeleted: false } });
    writeAudit("product_restore", req, { id });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: "Failed" }); }
};

const getFeatured = async (req, res) => {
  try {
    const top = await Product.find({ isDeleted: { $ne: true } }).sort({ salesCount: -1 }).limit(4);
    res.json(top.map(product => withCatalogModel(product.toObject())));
  } catch (err) { res.status(500).json({ success: false }); }
};

// ─── Review Logic ─────────────────────────────────────────────────────────────
const addReview = async (req, res) => {
  try {
    const { productId, rating, review, title, fit, comfort, recommend } = req.body;

    let userName = "Anonymous";
    let userId = "";

    const token = req.header("auth-token");
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret_ecom");
        // Token structure is { user: { id: "..." } }
        const foundUserId = decoded.user?.id || decoded.id || "";
        if (foundUserId) {
          userId = foundUserId;
          const userDoc = await Users.findById(userId);
          if (userDoc) {
            userName = userDoc.name || "User";
          }
        }
      } catch (err) {
        console.error("Review auth error:", err);
      }
    }

    // Guest reviews are still allowed (userId = ""), but a logged-in user
    // can only leave one review per product — the storefront also filters
    // "Write Review" out once one exists, this is the server-side backstop.
    if (userId) {
      const existing = await Review.findOne({ productId: Number(productId), userId });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "You have already reviewed this product.",
        });
      }
    }

    const newReview = new Review({
      productId: Number(productId),
      userId,
      userName,
      rating: Number(rating),
      review: (review || "").trim(),
      title: (title || "").trim(),
      fit: fit || "",
      comfort: comfort || "",
      recommend: recommend || "",
      date: new Date(),
    });

    await newReview.save();
    res.json({ success: true, reviewId: newReview._id });
  } catch (err) {
    console.error("addReview error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

const getReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ productId: Number(req.params.productId) }).sort({ date: -1 }).lean();

    // Review.userId is a string copy of the reviewer's Users._id captured at
    // write time — reviews don't store a photo themselves, so it's joined
    // in here rather than duplicating it onto every review document.
    const userIds = [...new Set(
      reviews.map((r) => r.userId).filter((id) => id && mongoose.Types.ObjectId.isValid(id))
    )];
    const users = userIds.length
      ? await Users.find({ _id: { $in: userIds } }).select("photo").lean()
      : [];
    const photoById = new Map(users.map((u) => [String(u._id), u.photo]));

    const reviewsWithPhoto = reviews.map((r) => ({
      ...r,
      userPhoto: photoById.get(String(r.userId)) || "",
    }));

    res.json(reviewsWithPhoto);
  } catch (err) { res.status(500).json({ success: false }); }
};

// ─── GET /myreviews — mobile-only: every review the logged-in user wrote,
// enriched with the product's name/image so it can be displayed without a
// second round-trip per item. ─────────────────────────────────────────────
const getMyReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ userId: String(req.user.id) }).sort({ date: -1 }).lean();
    const productIds = [...new Set(reviews.map((r) => r.productId))];
    const products = await Product.find({ id: { $in: productIds } }, "id name image").lean();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const enriched = reviews.map((r) => ({
      ...r,
      productName:  productMap.get(r.productId)?.name  || "Product",
      productImage: productMap.get(r.productId)?.image || null,
    }));

    res.json({ success: true, reviews: enriched });
  } catch (err) {
    console.error("getMyReviews error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

const getNewCollections = async (req, res) => {
  try {
    const products = await Product.find({ isDeleted: { $ne: true } }).sort({ date: -1 }).limit(8);
    res.json(products);
  } catch (err) { res.status(500).json({ success: false }); }
};

const addColorway = async (req, res) => {
  try {
    const { parentId, name, description, image, subImages, sizes } = req.body;
    const parent = await Product.findOne({ id: parentId });
    if (!parent) return res.status(404).json({ success: false, error: "Parent product not found" });

    const normalizedSizes = normalizeSizesToArray(sizes || []);
    const last = await Product.findOne({}).sort({ id: -1 }).lean();
    const id = last && last.id ? last.id + 1 : 1;
    const skuNumber = await getNextSkuNumber();

    const product = new Product({
      id,
      skuNumber,
      parentId,
      name,
      description: description || parent.description,
      image,
      subImages: subImages || [],
      category: parent.category,
      brand: parent.brand,
      subCategories: parent.subCategories,
      sizes: normalizedSizes,
      stock: normalizedSizes.reduce((acc, curr) => acc + Math.floor(Number(curr.quantity || 0)), 0),
      available: true,
    });

    await product.save();
    await createSkusForProduct(product.id, { sizesOverride: normalizedSizes });

    writeAudit("add_colorway", req, { productId: id, parentId, name });
    res.json({ success: true, id, skuNumber });
  } catch (err) {
    console.error("Add colorway error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
};

// ─── POST /bulk-addproducts ──────────────────────────────────────────────────
// Creates multiple products (e.g. 5 Nike + 5 Adidas shoes, plus bags/watches)
// in one validated batch transaction. All rows are validated up front so a bad
// row won't leave a half-imported batch behind.
const bulkAddProducts = async (req, res) => {
  try {
    const incomingList = Array.isArray(req.body?.products) ? req.body.products : null;
    if (!incomingList || incomingList.length === 0) {
      return res.status(400).json({ success: false, error: "Please provide at least one product to import." });
    }
    if (incomingList.length > 200) {
      return res.status(400).json({ success: false, error: "Maximum 200 products per bulk import." });
    }

    let adminEmail = req.user?.email || null;
    if (!adminEmail) {
      try {
        const token = req.header("auth-token") || "";
        const payload = jwt.verify(token, JWT_SECRET);
        adminEmail = payload.email || null;
      } catch { }
    }

    const rowErrors = [];
    const prepared = [];

    incomingList.forEach((raw, idx) => {
      const rowNum = idx + 1;
      const name = String(raw?.name || "").trim();
      const category = String(raw?.category || "").toLowerCase().trim();
      const brand = normalizeBrandSlug(raw?.brand);
      const description = String(raw?.description || "").trim();
      const image = String(raw?.image || "").trim();
      const subImages = Array.isArray(raw?.subImages) ? raw.subImages.filter(Boolean) : [];
      const featured = Boolean(raw?.featured);

      if (!name) {
        rowErrors.push({ row: rowNum, name: "", error: "Product name is required." });
        return;
      }
      if (!category) {
        rowErrors.push({ row: rowNum, name, error: "Category is required." });
        return;
      }

      const isSimple = SIMPLE_CATEGORIES.includes(category);
      if (isSimple) {
        const stockNum = Number(raw?.stock);
        const priceNum = Number(raw?.price);
        if (!Number.isInteger(stockNum) || stockNum < 1) {
          rowErrors.push({ row: rowNum, name, error: "Stock must be a whole number (min 1)." });
          return;
        }
        if (!Number.isFinite(priceNum) || priceNum < 0) {
          rowErrors.push({ row: rowNum, name, error: "Valid price is required." });
          return;
        }
        prepared.push({
          isSimple: true,
          name,
          category,
          brand: "",
          subCategories: [],
          description,
          image,
          subImages,
          featured,
          stock: stockNum,
          price: priceNum,
          sizes: [],
        });
      } else {
        const sizesArray = normalizeSizesToArray(raw?.sizes || []);
        const invalidSize = sizesArray.find(
          (s) => !s.size || !Number.isInteger(Number(s.quantity)) || Number(s.quantity) < 1 || !Number.isFinite(Number(s.price)) || Number(s.price) <= 0
        );
        if (sizesArray.length === 0) {
          rowErrors.push({ row: rowNum, name, error: "At least one size with whole-number qty ≥ 1 and price > 0 is required." });
          return;
        }
        if (invalidSize) {
          rowErrors.push({ row: rowNum, name, error: `Invalid size entry "${invalidSize.size || "?"}" — qty must be a whole number ≥ 1 and price > 0.` });
          return;
        }
        const totalStock = sizesArray.reduce((sum, s) => sum + Math.floor(Number(s.quantity || 0)), 0);
        prepared.push({
          isSimple: false,
          name,
          category,
          brand,
          subCategories: sanitizeSubCategories(raw?.subCategories),
          description,
          image,
          subImages,
          featured,
          stock: totalStock,
          price: sizesArray[0]?.price || 0,
          sizes: sizesArray,
        });
      }
    });

    if (rowErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: `${rowErrors.length} row(s) failed validation. Fix them and try again.`,
        rowErrors,
      });
    }

    const last = await Product.findOne({}).sort({ id: -1 }).lean();
    let nextId = last && last.id ? last.id + 1 : 1;

    const created = [];
    let totalUnits = 0;

    for (const item of prepared) {
      const id = nextId++;
      const skuNumber = await getNextSkuNumber();

      const productDoc = new Product({
        id,
        skuNumber,
        category: item.category,
        brand: item.brand,
        subCategories: item.subCategories,
        colorways: [],
        name: item.name,
        image: item.image,
        subImages: item.subImages,
        description: item.description,
        price: item.price,
        stock: item.stock,
        sizes: item.sizes,
        available: item.stock > 0,
        featured: item.featured,
      });

      await productDoc.save();

      if (item.isSimple) {
        const seqRange = await getNextSequences(item.stock);
        const inserts = Array.from({ length: item.stock }).map((_, i) => ({
          sequenceNumber: seqRange.start + i,
          productId: productDoc.id,
          skuNumber,
          productItemId: i + 1,
          productName: productDoc.name,
          productImage: productDoc.image || "",
          productPrice: item.price,
          category: item.category,
          brand: "",
          size: "—",
          status: "available",
          addedDate: new Date(),
          consignedBy: adminEmail,
        }));
        await ShoeSequence.insertMany(inserts);
      } else {
        await createSkusForProduct(productDoc.id, { sizesOverride: item.sizes, consignedBy: adminEmail });
      }

      totalUnits += item.stock;
      created.push({
        id: productDoc.id,
        skuNumber,
        name: productDoc.name,
        category: productDoc.category,
        brand: productDoc.brand,
        stock: item.stock,
      });
    }

    writeAudit("product_bulk_add", req, {
      importedCount: created.length,
      totalUnits,
      productIds: created.map((c) => c.id),
    });

    return res.json({
      success: true,
      importedCount: created.length,
      totalUnits,
      products: created,
    });
  } catch (err) {
    console.error("Bulk add products error:", err);
    return res.status(500).json({ success: false, error: "Server error: " + err.message });
  }
};

module.exports = {
  getAllProducts, addProduct, bulkAddProducts, editProduct, removeProduct, restoreProduct, getFeatured,
  getNewCollections, addColorway,
  fixSizes, fixAllSizes, migrateSizesWithPrices, migrateSkuNumbers,
  addReview, getReviews, getMyReviews
};
