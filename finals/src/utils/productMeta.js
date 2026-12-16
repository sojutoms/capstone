const BRAND_LABELS = {
  nb: "NEW BALANCE",
  "new balance": "NEW BALANCE",
  nike: "NIKE",
  adidas: "ADIDAS",
  puma: "PUMA",
  jordan: "JORDAN",
};

const CATEGORY_FALLBACK_BRAND = {
  shoes: "SNEAKERS",
  watch: "WATCHES",
  bags: "BAGS",
  collectibles: "COLLECTIBLES",
};

export const formatBrandLabel = (brand, category) => {
  const raw = String(brand || "").trim();
  if (raw) {
    const key = raw.toLowerCase();
    return BRAND_LABELS[key] || raw.toUpperCase();
  }
  const catKey = String(category || "").toLowerCase();
  return CATEGORY_FALLBACK_BRAND[catKey] || "GOODSOLES";
};

export const normalizeSizeEntries = (sizes) => {
  if (!sizes) return [];
  const entries = [];

  if (Array.isArray(sizes)) {
    sizes.forEach((s) => {
      if (!s || typeof s !== "object") return;
      const label = String(s.size ?? "").trim();
      if (!label) return;
      entries.push({
        size: label,
        quantity: Math.max(0, Math.floor(Number(s.quantity ?? s.qty ?? s.stock ?? 0) || 0)),
        price: Number(s.price ?? 0) || 0,
      });
    });
  } else if (typeof sizes === "object") {
    Object.entries(sizes).forEach(([label, val]) => {
      const cleanLabel = String(label || "").trim();
      if (!cleanLabel) return;
      if (val && typeof val === "object") {
        entries.push({
          size: cleanLabel,
          quantity: Math.max(0, Math.floor(Number(val.quantity ?? val.qty ?? val.stock ?? 0) || 0)),
          price: Number(val.price ?? 0) || 0,
        });
      } else {
        entries.push({
          size: cleanLabel,
          quantity: Math.max(0, Math.floor(Number(val ?? 0) || 0)),
          price: 0,
        });
      }
    });
  }

  return entries.sort((a, b) => {
    const na = parseFloat(a.size);
    const nb = parseFloat(b.size);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.size.localeCompare(b.size);
  });
};

export const getProductInventory = (product) => {
  if (!product) {
    return {
      allSizes: [],
      inStockSizes: [],
      hasSizedVariants: false,
      totalStock: 0,
      isSoldOut: true,
      isLowStock: false,
      badge: null,
      specHint: "",
    };
  }

  const category = String(product.category || "").toLowerCase();
  const rawSizes = product.sizes || product.variants || product.price_map;
  const allSizes = normalizeSizeEntries(rawSizes);
  const hasSizedVariants = allSizes.length > 0;
  const inStockSizes = allSizes.filter((s) => s.quantity > 0);

  let totalStock = 0;
  if (hasSizedVariants) {
    totalStock = inStockSizes.reduce((sum, s) => sum + s.quantity, 0);
  } else if (product.stock !== undefined && product.stock !== null) {
    totalStock = Math.max(0, Math.floor(Number(product.stock) || 0));
  } else if (product.available === false) {
    totalStock = 0;
  } else {
    totalStock = 1;
  }

  const isSoldOut = product.available === false || totalStock <= 0;
  const isLowStock = !isSoldOut && totalStock <= 3;

  // Priority: SOLD OUT > LOW STOCK > NEW
  let badge = null;
  if (isSoldOut) {
    badge = { type: "sold-out", label: "SOLD OUT" };
  } else if (isLowStock) {
    badge = { type: "low-stock", label: "LOW STOCK" };
  } else if (product.isNew) {
    badge = { type: "new", label: "NEW" };
  }

  let specHint = "";
  if (hasSizedVariants) {
    const source = inStockSizes.length > 0 ? inStockSizes : allSizes;
    const first = source[0]?.size;
    const last = source[source.length - 1]?.size;
    const isNumericShoe = category === "shoes" || (Number.isFinite(parseFloat(first)) && !/[a-zA-Z]/.test(first));
    if (first && last) {
      const range = first === last ? first : `${first}–${last}`;
      specHint = isNumericShoe ? `US ${range}` : range;
    }
  } else if (category === "watch") {
    specHint = isSoldOut ? "SOLD OUT" : "AUTHENTIC";
  } else if (category === "bags" || category === "collectibles") {
    specHint = isSoldOut ? "SOLD OUT" : "ONE SIZE";
  } else if (!isSoldOut) {
    specHint = `${totalStock} LEFT`;
  }

  return {
    allSizes,
    inStockSizes,
    hasSizedVariants,
    totalStock,
    isSoldOut,
    isLowStock,
    badge,
    specHint,
  };
};
