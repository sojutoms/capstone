import React, { useState, useMemo, useRef } from "react";
import { authorizedFetch } from "../../services/api";
import "./BulkImportTab.css";

const SIMPLE_CATEGORIES = ["bags", "collectibles"];
const WATCH_CATEGORIES = ["watch", "watches"];
const FALLBACK_SHOE_SIZES = ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13"];
const WATCH_SIZES = ["36", "38", "40", "42", "44", "46"];
const SUBCATEGORIES = ["lifestyle", "running", "basketball", "football"];

// ── RFC-4180 CSV parser (supports quoted commas & CRLF/LF) ───────────────────
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const src = String(text || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && src[i + 1] === "\n") i++;
        row.push(field.trim());
        if (row.some((cell) => cell !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx].trim() : "";
    });
    return obj;
  });
}

// Parses "8:2:6500; 9:3:6500; 10:1:7000" -> [{ size: "8", quantity: 2, price: 6500 }, ...]
function parseSizesSpec(spec) {
  const raw = String(spec || "").trim();
  if (!raw) return [];
  return raw
    .split(/[;|]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [size, qty, price] = part.split(":").map((s) => (s || "").trim());
      return {
        size: size || "",
        quantity: qty ? Number(qty) : 0,
        price: price ? Number(price) : 0,
      };
    });
}

function downloadFile(filename, content) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

let rowUid = 1;
const nextUid = () => `r_${rowUid++}_${Date.now()}`;

const makeEmptyProductRow = (defaultCategory = "shoes", defaultBrand = "nike") => ({
  uid: nextUid(),
  name: "",
  category: defaultCategory,
  brand: defaultBrand,
  subCategories: ["lifestyle"],
  sizesSpec: "8:2:6500; 9:2:6500; 10:1:6800",
  stock: "",
  price: "",
  description: "",
  image: "",
  uploading: false,
});

const makeEmptyStockRow = () => ({
  uid: nextUid(),
  productId: "",
  size: "",
  quantity: "1",
  sellingPrice: "",
  costPrice: "",
});

const BulkImportTab = ({
  allproducts = [],
  categories = [],
  brands = [],
  shoeSizes = FALLBACK_SHOE_SIZES,
  getEffectiveSizes,
  showToast,
  onImported,
  canAddProducts = true,
  canAddStock = true,
}) => {
  const defaultMode = canAddProducts ? "products" : "stock";
  const [mode, setMode] = useState(defaultMode);

  // ── Products bulk state ──────────────────────────────────────────────────
  const [productRows, setProductRows] = useState(() => [makeEmptyProductRow()]);
  const [productRowErrors, setProductRowErrors] = useState({});
  const [importingProducts, setImportingProducts] = useState(false);
  const productCsvRef = useRef(null);

  // ── Stock bulk state ─────────────────────────────────────────────────────
  const [stockRows, setStockRows] = useState(() => [makeEmptyStockRow()]);
  const [stockRowErrors, setStockRowErrors] = useState({});
  const [importingStock, setImportingStock] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [defaultCostPrice, setDefaultCostPrice] = useState("");
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split("T")[0]);
  const [batchNotes, setBatchNotes] = useState("");
  const stockCsvRef = useRef(null);

  const activeProducts = useMemo(
    () => (allproducts || []).filter((p) => !p.isDeleted).sort((a, b) => Number(a.id) - Number(b.id)),
    [allproducts]
  );

  const productById = useMemo(() => {
    const map = {};
    activeProducts.forEach((p) => { map[String(p.id)] = p; });
    return map;
  }, [activeProducts]);

  const categoryOptions = useMemo(() => {
    if (categories.length > 0) return categories.map((c) => ({ slug: c.slug, name: c.name }));
    return [
      { slug: "shoes", name: "Shoes" },
      { slug: "watch", name: "Watch" },
      { slug: "bags", name: "Bags" },
      { slug: "collectibles", name: "Collectibles" },
    ];
  }, [categories]);

  const brandsForCategory = (cat) => {
    const slug = String(cat || "").toLowerCase();
    const list = brands.filter((b) => String(b.parentCategory || "").toLowerCase() === slug);
    if (list.length > 0) return list;
    if (slug === "shoes") {
      return [
        { slug: "nike", name: "Nike" },
        { slug: "adidas", name: "Adidas" },
        { slug: "puma", name: "Puma" },
        { slug: "nb", name: "New Balance" },
      ];
    }
    return [];
  };

  // ── Products row helpers ─────────────────────────────────────────────────
  const updateProductRow = (uid, patch) => {
    setProductRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
    setProductRowErrors((prev) => {
      if (!prev[uid]) return prev;
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  };

  const duplicateProductRow = (row) => {
    setProductRows((prev) => {
      const idx = prev.findIndex((r) => r.uid === row.uid);
      const copy = { ...row, uid: nextUid(), name: row.name ? `${row.name} (Copy)` : "", uploading: false };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const removeProductRow = (uid) => {
    setProductRows((prev) => (prev.length > 1 ? prev.filter((r) => r.uid !== uid) : [makeEmptyProductRow()]));
  };

  const handleRowImageUpload = async (uid, file) => {
    if (!file) return;
    updateProductRow(uid, { uploading: true });
    try {
      const fd = new FormData();
      fd.append("product", file);
      const res = await authorizedFetch("/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.image_url) {
        updateProductRow(uid, { image: data.image_url, uploading: false });
      } else {
        showToast({ message: data.error || "Image upload failed", type: "error" });
        updateProductRow(uid, { uploading: false });
      }
    } catch {
      showToast({ message: "Image upload failed", type: "error" });
      updateProductRow(uid, { uploading: false });
    }
  };

  const downloadProductTemplate = () => {
    const csv = [
      "name,category,brand,subCategories,sizes,stock,price,description,image",
      '"Nike Dunk Low Panda",shoes,nike,"lifestyle","8:2:6500; 9:3:6500; 10:2:6800",,,"Classic black and white Dunk Low",',
      '"Nike Air Force 1 White",shoes,nike,"lifestyle","8:3:5800; 9:2:5800; 10:2:5800",,,"Iconic triple white Air Force 1",',
      '"Adidas Samba OG White",shoes,adidas,"lifestyle","7.5:2:6200; 8.5:3:6200; 9.5:2:6200",,,"Timeless Adidas Samba OG",',
      '"Adidas Ultraboost Light",shoes,adidas,"running","8:2:8500; 9:2:8500; 10:1:8500",,,"Lightweight running sneaker",',
    ].join("\r\n");
    downloadFile("goodsoles_bulk_products_template.csv", csv);
  };

  const handleProductCsvUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCSV(reader.result);
      if (!parsed.length) {
        showToast({ message: "CSV is empty or has no data rows.", type: "warning" });
        return;
      }
      const mapped = parsed.map((obj) => {
        const cat = (obj.category || "shoes").toLowerCase();
        const subs = (obj.subcategories || obj.subcategory || "")
          .split(/[;|,]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        return {
          uid: nextUid(),
          name: obj.name || "",
          category: cat,
          brand: (obj.brand || "").toLowerCase(),
          subCategories: subs.length ? subs : (cat === "shoes" ? ["lifestyle"] : []),
          sizesSpec: obj.sizes || "",
          stock: obj.stock || "",
          price: obj.price || "",
          description: obj.description || "",
          image: obj.image || "",
          uploading: false,
        };
      });
      setProductRows(mapped);
      setProductRowErrors({});
      showToast({ message: `Loaded ${mapped.length} product row(s) from CSV. Review and click Import.`, type: "success" });
    };
    reader.readAsText(file);
  };

  const productSummary = useMemo(() => {
    let totalUnits = 0;
    productRows.forEach((r) => {
      if (SIMPLE_CATEGORIES.includes((r.category || "").toLowerCase())) {
        totalUnits += Math.max(0, Math.floor(Number(r.stock || 0)));
      } else {
        const parsed = parseSizesSpec(r.sizesSpec);
        totalUnits += parsed.reduce((sum, s) => sum + Math.max(0, Math.floor(Number(s.quantity || 0))), 0);
      }
    });
    return { count: productRows.length, totalUnits };
  }, [productRows]);

  const handleImportProducts = async () => {
    if (importingProducts) return;
    const localErrors = {};
    const payloadProducts = [];

    productRows.forEach((r) => {
      const cat = String(r.category || "").toLowerCase().trim();
      const isSimple = SIMPLE_CATEGORIES.includes(cat);
      if (!r.name.trim()) {
        localErrors[r.uid] = "Product name is required.";
        return;
      }
      if (!cat) {
        localErrors[r.uid] = "Category is required.";
        return;
      }
      if (isSimple) {
        const st = Number(r.stock);
        const pr = Number(r.price);
        if (!Number.isInteger(st) || st < 1) {
          localErrors[r.uid] = "Whole-number stock ≥ 1 required.";
          return;
        }
        if (!Number.isFinite(pr) || pr < 0) {
          localErrors[r.uid] = "Valid price required.";
          return;
        }
        payloadProducts.push({
          name: r.name.trim(),
          category: cat,
          brand: "",
          stock: st,
          price: pr,
          description: r.description.trim(),
          image: r.image.trim(),
        });
      } else {
        const sizes = parseSizesSpec(r.sizesSpec);
        if (!sizes.length) {
          localErrors[r.uid] = "Enter sizes as size:qty:price (e.g. 8:2:6500; 9:3:6500).";
          return;
        }
        const bad = sizes.find(
          (s) => !s.size || !Number.isInteger(s.quantity) || s.quantity < 1 || !Number.isFinite(s.price) || s.price <= 0
        );
        if (bad) {
          localErrors[r.uid] = `Invalid size "${bad.size || "?"}" — use size:qty:price (whole qty ≥ 1, price > 0).`;
          return;
        }
        payloadProducts.push({
          name: r.name.trim(),
          category: cat,
          brand: r.brand.trim(),
          subCategories: r.subCategories,
          sizes,
          description: r.description.trim(),
          image: r.image.trim(),
        });
      }
    });

    if (Object.keys(localErrors).length > 0) {
      setProductRowErrors(localErrors);
      showToast({ message: `Fix ${Object.keys(localErrors).length} highlighted row(s) before importing.`, type: "error" });
      return;
    }

    setImportingProducts(true);
    setProductRowErrors({});
    try {
      const res = await authorizedFetch("/bulk-addproducts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: payloadProducts }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (Array.isArray(data.rowErrors)) {
          const map = {};
          data.rowErrors.forEach((re) => {
            const target = productRows[re.row - 1];
            if (target) map[target.uid] = re.error;
          });
          setProductRowErrors(map);
        }
        showToast({ message: data.error || "Bulk product import failed.", type: "error" });
        return;
      }

      showToast({
        message: `Imported ${data.importedCount} product(s) (${data.totalUnits} total units) with SKUs assigned.`,
        type: "success",
      });
      setProductRows([makeEmptyProductRow()]);
      window.dispatchEvent(new CustomEvent("skus-updated"));
      window.dispatchEvent(new CustomEvent("stock-updated"));
      onImported?.();
    } catch {
      showToast({ message: "Network error during bulk product import.", type: "error" });
    } finally {
      setImportingProducts(false);
    }
  };

  // ── Stock row helpers ────────────────────────────────────────────────────
  const getSizesForProduct = (product) => {
    if (!product) return shoeSizes;
    const cat = String(product.category || "").toLowerCase();
    if (SIMPLE_CATEGORIES.includes(cat)) return ["—"];
    if (WATCH_CATEGORIES.includes(cat)) return WATCH_SIZES;
    return shoeSizes;
  };

  const getSuggestedPrice = (product, size) => {
    if (!product) return "";
    const live = getEffectiveSizes ? getEffectiveSizes(product) : {};
    const cat = String(product.category || "").toLowerCase();
    if (SIMPLE_CATEGORIES.includes(cat)) {
      const p = live["—"]?.price || live.single?.price || product.price || 0;
      return p > 0 ? String(p) : "";
    }
    const p = live[size]?.price || product.sizes?.find((s) => String(s.size) === String(size))?.price || product.price || 0;
    return p > 0 ? String(p) : "";
  };

  const updateStockRow = (uid, patch) => {
    setStockRows((prev) =>
      prev.map((r) => {
        if (r.uid !== uid) return r;
        const merged = { ...r, ...patch };
        if (patch.productId !== undefined) {
          const prod = productById[String(patch.productId)];
          const sizes = getSizesForProduct(prod);
          const nextSize = sizes.includes(merged.size) ? merged.size : sizes[0] || "";
          merged.size = nextSize;
          const suggested = getSuggestedPrice(prod, nextSize);
          if (suggested) merged.sellingPrice = suggested;
        } else if (patch.size !== undefined && merged.productId) {
          const prod = productById[String(merged.productId)];
          const suggested = getSuggestedPrice(prod, patch.size);
          if (suggested && !merged.sellingPrice) merged.sellingPrice = suggested;
        }
        return merged;
      })
    );
    setStockRowErrors((prev) => {
      if (!prev[uid]) return prev;
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  };

  const duplicateStockRow = (row) => {
    setStockRows((prev) => {
      const idx = prev.findIndex((r) => r.uid === row.uid);
      const copy = { ...row, uid: nextUid() };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const removeStockRow = (uid) => {
    setStockRows((prev) => (prev.length > 1 ? prev.filter((r) => r.uid !== uid) : [makeEmptyStockRow()]));
  };

  const downloadStockTemplate = () => {
    const sampleLines = activeProducts.slice(0, 4).map((p) => {
      const isSimple = SIMPLE_CATEGORIES.includes((p.category || "").toLowerCase());
      const sz = isSimple ? "—" : (p.sizes?.[0]?.size || "9");
      const pr = p.sizes?.[0]?.price || p.price || 6500;
      const safeName = `"${String(p.name || "").replace(/"/g, '""')}"`;
      return `${p.id},${safeName},${sz},3,${pr},4500,"Main Supplier","Restock batch"`;
    });
    if (!sampleLines.length) {
      sampleLines.push('1,"Nike Dunk Low Panda",9,3,6500,4500,"Main Supplier","Restock batch"');
    }
    const csv = ["productId,productName,size,quantity,sellingPrice,costPrice,supplierName,notes", ...sampleLines].join("\r\n");
    downloadFile("goodsoles_bulk_stock_template.csv", csv);
  };

  const handleStockCsvUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCSV(reader.result);
      if (!parsed.length) {
        showToast({ message: "CSV is empty or has no data rows.", type: "warning" });
        return;
      }
      const byName = {};
      activeProducts.forEach((p) => { byName[String(p.name || "").trim().toLowerCase()] = p; });

      const mapped = parsed.map((obj) => {
        const pid = obj.productid || obj.id || "";
        const pname = obj.productname || obj.name || "";
        const matched = productById[String(pid)] || byName[pname.toLowerCase()] || null;
        return {
          uid: nextUid(),
          productId: matched ? String(matched.id) : String(pid || ""),
          size: obj.size || (matched && SIMPLE_CATEGORIES.includes((matched.category || "").toLowerCase()) ? "—" : ""),
          quantity: obj.quantity || obj.qty || "1",
          sellingPrice: obj.sellingprice || obj.price || "",
          costPrice: obj.costprice || "",
        };
      });
      if (parsed[0]?.suppliername && !supplierName) setSupplierName(parsed[0].suppliername);
      if (parsed[0]?.notes && !batchNotes) setBatchNotes(parsed[0].notes);
      setStockRows(mapped);
      setStockRowErrors({});
      showToast({ message: `Loaded ${mapped.length} stock line(s) from CSV. Review and click Import.`, type: "success" });
    };
    reader.readAsText(file);
  };

  const stockSummary = useMemo(() => {
    const prodSet = new Set();
    let totalUnits = 0;
    stockRows.forEach((r) => {
      if (r.productId) prodSet.add(r.productId);
      totalUnits += Math.max(0, Math.floor(Number(r.quantity || 0)));
    });
    return { lines: stockRows.length, products: prodSet.size, totalUnits };
  }, [stockRows]);

  const handleImportStock = async () => {
    if (importingStock) return;
    const localErrors = {};
    const items = [];

    stockRows.forEach((r) => {
      const prod = productById[String(r.productId)];
      if (!prod) {
        localErrors[r.uid] = "Select a valid product.";
        return;
      }
      const isSimple = SIMPLE_CATEGORIES.includes((prod.category || "").toLowerCase());
      const sz = isSimple ? "—" : String(r.size || "").trim();
      const qty = Number(r.quantity);
      const price = Number(r.sellingPrice);

      if (!isSimple && !sz) {
        localErrors[r.uid] = "Select a size.";
        return;
      }
      if (!Number.isInteger(qty) || qty < 1) {
        localErrors[r.uid] = "Whole-number qty ≥ 1 required.";
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        localErrors[r.uid] = "Selling price must be > 0.";
        return;
      }
      items.push({
        productId: prod.id,
        size: sz,
        quantity: qty,
        sellingPrice: price,
        costPrice: r.costPrice !== "" ? Number(r.costPrice) : undefined,
      });
    });

    if (Object.keys(localErrors).length > 0) {
      setStockRowErrors(localErrors);
      showToast({ message: `Fix ${Object.keys(localErrors).length} highlighted row(s) before importing.`, type: "error" });
      return;
    }

    setImportingStock(true);
    setStockRowErrors({});
    try {
      const res = await authorizedFetch("/bulk-addstock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierName: supplierName.trim(),
          costPrice: Number(defaultCostPrice || 0),
          receivedDate,
          notes: batchNotes.trim(),
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (Array.isArray(data.rowErrors)) {
          const map = {};
          data.rowErrors.forEach((re) => {
            const target = stockRows[re.row - 1];
            if (target) map[target.uid] = re.error;
          });
          setStockRowErrors(map);
        }
        showToast({ message: data.error || "Bulk stock import failed.", type: "error" });
        return;
      }

      showToast({
        message: `Added ${data.totalUnits} unit(s) across ${data.productsUpdated} product(s).`,
        type: "success",
      });
      setStockRows([makeEmptyStockRow()]);
      window.dispatchEvent(new CustomEvent("skus-updated"));
      window.dispatchEvent(new CustomEvent("stock-updated"));
      onImported?.();
    } catch {
      showToast({ message: "Network error during bulk stock import.", type: "error" });
    } finally {
      setImportingStock(false);
    }
  };

  return (
    <div className="bulk-import-container">
      {/* Mode Switcher */}
      <div className="bulk-header">
        <div>
          <h2 className="bulk-title">BULK IMPORT</h2>
          <p className="bulk-subtitle">
            Add multiple different products (e.g. Nike, Adidas, watches) or restock multiple products & sizes in a single transaction.
          </p>
        </div>
        <div className="bulk-mode-switch">
          {canAddProducts && (
            <button
              type="button"
              className={`bulk-mode-btn ${mode === "products" ? "active" : ""}`}
              onClick={() => setMode("products")}
            >
              Bulk Add Products
            </button>
          )}
          {canAddStock && (
            <button
              type="button"
              className={`bulk-mode-btn ${mode === "stock" ? "active" : ""}`}
              onClick={() => setMode("stock")}
            >
              Bulk Add Stock
            </button>
          )}
        </div>
      </div>

      {/* ═══════════════ BULK ADD PRODUCTS ═══════════════ */}
      {mode === "products" && canAddProducts && (
        <div className="bulk-card">
          <div className="bulk-toolbar">
            <div className="bulk-toolbar-left">
              <button type="button" className="bulk-btn bulk-btn-secondary" onClick={downloadProductTemplate}>
                ↓ Download CSV Template
              </button>
              <button type="button" className="bulk-btn bulk-btn-secondary" onClick={() => productCsvRef.current?.click()}>
                ↑ Upload CSV
              </button>
              <input ref={productCsvRef} type="file" accept=".csv,text/csv" hidden onChange={handleProductCsvUpload} />
              <button
                type="button"
                className="bulk-btn bulk-btn-secondary"
                onClick={() => {
                  const last = productRows[productRows.length - 1];
                  setProductRows((prev) => [...prev, makeEmptyProductRow(last?.category || "shoes", last?.brand || "nike")]);
                }}
              >
                + Add Row
              </button>
            </div>
            <div className="bulk-toolbar-right">
              <span className="bulk-stat">
                <strong>{productSummary.count}</strong> product(s) · <strong>{productSummary.totalUnits}</strong> unit(s)
              </span>
              <button
                type="button"
                className="bulk-btn bulk-btn-ghost"
                onClick={() => { setProductRows([makeEmptyProductRow()]); setProductRowErrors({}); }}
              >
                Clear
              </button>
              <button
                type="button"
                className="bulk-btn bulk-btn-primary"
                disabled={importingProducts}
                onClick={handleImportProducts}
              >
                {importingProducts ? "IMPORTING…" : `IMPORT ${productSummary.count} PRODUCT(S)`}
              </button>
            </div>
          </div>

          <p className="bulk-hint">
            Sizes format for shoes/watches: <code>size:qty:price</code> separated by semicolons — e.g.{" "}
            <code>8:2:6500; 9:3:6500; 10:1:7000</code>.
          </p>

          <div className="bulk-table-wrap">
            <table className="bulk-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>#</th>
                  <th style={{ minWidth: 190 }}>Product Name *</th>
                  <th style={{ width: 120 }}>Category *</th>
                  <th style={{ width: 125 }}>Brand</th>
                  <th style={{ minWidth: 230 }}>Sizes (size:qty:price) / Stock & Price *</th>
                  <th style={{ minWidth: 150 }}>Subcategories</th>
                  <th style={{ minWidth: 165 }}>Image (URL or Upload)</th>
                  <th style={{ minWidth: 150 }}>Description</th>
                  <th style={{ width: 88 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {productRows.map((row, idx) => {
                  const isSimple = SIMPLE_CATEGORIES.includes((row.category || "").toLowerCase());
                  const availBrands = brandsForCategory(row.category);
                  const err = productRowErrors[row.uid];

                  return (
                    <React.Fragment key={row.uid}>
                      <tr className={err ? "bulk-row-error" : ""}>
                        <td className="bulk-row-num">{idx + 1}</td>
                        <td>
                          <input
                            className="bulk-input"
                            value={row.name}
                            onChange={(e) => updateProductRow(row.uid, { name: e.target.value })}
                            placeholder="e.g. Nike Dunk Low Panda"
                          />
                        </td>
                        <td>
                          <select
                            className="bulk-input"
                            value={row.category}
                            onChange={(e) => {
                              const nextCat = e.target.value;
                              const nextBrands = brandsForCategory(nextCat);
                              updateProductRow(row.uid, {
                                category: nextCat,
                                brand: nextBrands[0]?.slug || "",
                                subCategories: nextCat === "shoes" ? ["lifestyle"] : [],
                              });
                            }}
                          >
                            {categoryOptions.map((c) => (
                              <option key={c.slug} value={c.slug}>{c.name}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {isSimple ? (
                            <span className="bulk-muted">—</span>
                          ) : availBrands.length > 0 ? (
                            <select
                              className="bulk-input"
                              value={row.brand}
                              onChange={(e) => updateProductRow(row.uid, { brand: e.target.value })}
                            >
                              <option value="">None</option>
                              {availBrands.map((b) => (
                                <option key={b.slug} value={b.slug}>{b.name}</option>
                              ))}
                            </select>
                          ) : (
                            <input
                              className="bulk-input"
                              value={row.brand}
                              onChange={(e) => updateProductRow(row.uid, { brand: e.target.value })}
                              placeholder="Brand"
                            />
                          )}
                        </td>
                        <td>
                          {isSimple ? (
                            <div className="bulk-inline-pair">
                              <input
                                className="bulk-input"
                                type="number"
                                min="1"
                                step="1"
                                value={row.stock}
                                onChange={(e) => updateProductRow(row.uid, { stock: e.target.value })}
                                placeholder="Qty"
                              />
                              <input
                                className="bulk-input"
                                type="number"
                                min="0"
                                value={row.price}
                                onChange={(e) => updateProductRow(row.uid, { price: e.target.value })}
                                placeholder="Price (₱)"
                              />
                            </div>
                          ) : (
                            <input
                              className="bulk-input bulk-mono"
                              value={row.sizesSpec}
                              onChange={(e) => updateProductRow(row.uid, { sizesSpec: e.target.value })}
                              placeholder="8:2:6500; 9:3:6500"
                            />
                          )}
                        </td>
                        <td>
                          {row.category === "shoes" ? (
                            <div className="bulk-subcat-chips">
                              {SUBCATEGORIES.map((sc) => {
                                const active = row.subCategories.includes(sc);
                                return (
                                  <button
                                    key={sc}
                                    type="button"
                                    className={`bulk-chip ${active ? "active" : ""}`}
                                    onClick={() => {
                                      const next = active
                                        ? row.subCategories.filter((x) => x !== sc)
                                        : [...row.subCategories, sc];
                                      updateProductRow(row.uid, { subCategories: next });
                                    }}
                                  >
                                    {sc}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="bulk-muted">—</span>
                          )}
                        </td>
                        <td>
                          <div className="bulk-img-cell">
                            {row.image && <img src={row.image} alt="" className="bulk-thumb" />}
                            <input
                              className="bulk-input"
                              value={row.image}
                              onChange={(e) => updateProductRow(row.uid, { image: e.target.value })}
                              placeholder="Image URL"
                            />
                            <label className="bulk-upload-mini" title="Upload image">
                              {row.uploading ? "…" : "↑"}
                              <input
                                type="file"
                                accept="image/*"
                                hidden
                                disabled={row.uploading}
                                onChange={(e) => handleRowImageUpload(row.uid, e.target.files?.[0])}
                              />
                            </label>
                          </div>
                        </td>
                        <td>
                          <input
                            className="bulk-input"
                            value={row.description}
                            onChange={(e) => updateProductRow(row.uid, { description: e.target.value })}
                            placeholder="Optional notes"
                          />
                        </td>
                        <td>
                          <div className="bulk-row-actions">
                            <button
                              type="button"
                              className="bulk-icon-btn"
                              title="Duplicate row"
                              onClick={() => duplicateProductRow(row)}
                            >
                              ⧉
                            </button>
                            <button
                              type="button"
                              className="bulk-icon-btn danger"
                              title="Remove row"
                              onClick={() => removeProductRow(row.uid)}
                            >
                              ✕
                            </button>
                          </div>
                        </td>
                      </tr>
                      {err && (
                        <tr className="bulk-row-err-msg">
                          <td colSpan={9}>⚠ Row {idx + 1}: {err}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════ BULK ADD STOCK ═══════════════ */}
      {mode === "stock" && canAddStock && (
        <div className="bulk-card">
          <div className="bulk-batch-meta">
            <div className="bulk-meta-field">
              <label>Supplier / Consignor</label>
              <input
                className="bulk-input"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g. Sneaker Hub PH"
              />
            </div>
            <div className="bulk-meta-field">
              <label>Default Cost Price (₱)</label>
              <input
                className="bulk-input"
                type="number"
                min="0"
                value={defaultCostPrice}
                onChange={(e) => setDefaultCostPrice(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="bulk-meta-field">
              <label>Received Date</label>
              <input
                className="bulk-input"
                type="date"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
              />
            </div>
            <div className="bulk-meta-field">
              <label>Batch Notes</label>
              <input
                className="bulk-input"
                value={batchNotes}
                onChange={(e) => setBatchNotes(e.target.value)}
                placeholder="e.g. December restock"
              />
            </div>
          </div>

          <div className="bulk-toolbar">
            <div className="bulk-toolbar-left">
              <button type="button" className="bulk-btn bulk-btn-secondary" onClick={downloadStockTemplate}>
                ↓ Download Stock CSV Template
              </button>
              <button type="button" className="bulk-btn bulk-btn-secondary" onClick={() => stockCsvRef.current?.click()}>
                ↑ Upload CSV
              </button>
              <input ref={stockCsvRef} type="file" accept=".csv,text/csv" hidden onChange={handleStockCsvUpload} />
              <button
                type="button"
                className="bulk-btn bulk-btn-secondary"
                onClick={() => setStockRows((prev) => [...prev, makeEmptyStockRow()])}
              >
                + Add Stock Line
              </button>
            </div>
            <div className="bulk-toolbar-right">
              <span className="bulk-stat">
                <strong>{stockSummary.products}</strong> product(s) · <strong>{stockSummary.lines}</strong> line(s) ·{" "}
                <strong>{stockSummary.totalUnits}</strong> unit(s)
              </span>
              <button
                type="button"
                className="bulk-btn bulk-btn-ghost"
                onClick={() => { setStockRows([makeEmptyStockRow()]); setStockRowErrors({}); }}
              >
                Clear
              </button>
              <button
                type="button"
                className="bulk-btn bulk-btn-primary"
                disabled={importingStock}
                onClick={handleImportStock}
              >
                {importingStock ? "IMPORTING…" : `IMPORT ${stockSummary.totalUnits} UNIT(S)`}
              </button>
            </div>
          </div>

          <div className="bulk-table-wrap">
            <table className="bulk-table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>#</th>
                  <th style={{ minWidth: 260 }}>Product *</th>
                  <th style={{ width: 120 }}>Size *</th>
                  <th style={{ width: 100 }}>Qty *</th>
                  <th style={{ width: 140 }}>Selling Price (₱) *</th>
                  <th style={{ width: 135 }}>Cost Override (₱)</th>
                  <th style={{ width: 88 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stockRows.map((row, idx) => {
                  const prod = productById[String(row.productId)];
                  const sizes = getSizesForProduct(prod);
                  const isSimple = prod && SIMPLE_CATEGORIES.includes((prod.category || "").toLowerCase());
                  const err = stockRowErrors[row.uid];

                  return (
                    <React.Fragment key={row.uid}>
                      <tr className={err ? "bulk-row-error" : ""}>
                        <td className="bulk-row-num">{idx + 1}</td>
                        <td>
                          <select
                            className="bulk-input"
                            value={row.productId}
                            onChange={(e) => updateStockRow(row.uid, { productId: e.target.value })}
                          >
                            <option value="">Select a product…</option>
                            {activeProducts.map((p) => (
                              <option key={p.id} value={String(p.id)}>
                                #{p.id} — {p.name}{p.brand ? ` (${p.brand.toUpperCase()})` : ""}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {isSimple ? (
                            <span className="bulk-muted">Single (—)</span>
                          ) : (
                            <select
                              className="bulk-input"
                              value={row.size}
                              disabled={!prod}
                              onChange={(e) => updateStockRow(row.uid, { size: e.target.value })}
                            >
                              <option value="">Size…</option>
                              {sizes.map((sz) => (
                                <option key={sz} value={sz}>{sz}</option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td>
                          <input
                            className="bulk-input"
                            type="number"
                            min="1"
                            step="1"
                            value={row.quantity}
                            onChange={(e) => updateStockRow(row.uid, { quantity: e.target.value.replace(/\D/g, "") })}
                            placeholder="1"
                          />
                        </td>
                        <td>
                          <input
                            className="bulk-input"
                            type="number"
                            min="1"
                            value={row.sellingPrice}
                            onChange={(e) => updateStockRow(row.uid, { sellingPrice: e.target.value })}
                            placeholder="₱ Selling Price"
                          />
                        </td>
                        <td>
                          <input
                            className="bulk-input"
                            type="number"
                            min="0"
                            value={row.costPrice}
                            onChange={(e) => updateStockRow(row.uid, { costPrice: e.target.value })}
                            placeholder={defaultCostPrice ? `Default (${defaultCostPrice})` : "Optional"}
                          />
                        </td>
                        <td>
                          <div className="bulk-row-actions">
                            <button
                              type="button"
                              className="bulk-icon-btn"
                              title="Duplicate line (e.g. add another size)"
                              onClick={() => duplicateStockRow(row)}
                            >
                              ⧉
                            </button>
                            <button
                              type="button"
                              className="bulk-icon-btn danger"
                              title="Remove line"
                              onClick={() => removeStockRow(row.uid)}
                            >
                              ✕
                            </button>
                          </div>
                        </td>
                      </tr>
                      {err && (
                        <tr className="bulk-row-err-msg">
                          <td colSpan={7}>⚠ Row {idx + 1}: {err}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default BulkImportTab;
