const path = require("path");

// Match both ID and colorway so reused IDs cannot show the wrong shoe.
const shoes = new Map([
  [59, ["nike-air-force-1-low-07-white-monarch", "nike-air-force-1-low-white-monarch.glb"]],
  [60, ["new-balance-574-legacy-navy-angora", "new-balance-574-legacy-navy-angora.glb"]],
  [61, ["puma-x-tmc-suede-status-symbol", "puma-tmc-suede-status-symbol.glb"]],
]);

function catalogModelPath(product) {
  const entry = shoes.get(Number(product?.id));
  if (!entry) return null;
  const name = String(product.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return name === entry[0] ? path.join(__dirname, "../public/models", entry[1]) : null;
}

function withCatalogModel(product) {
  if (!catalogModelPath(product)) return product;
  return {
    ...product,
    model3d: {
      ...product.model3d,
      status: "ready",
      glbUrl: `/model-glb/${product.id}`,
      taskId: null,
      error: "",
      turntableFrames: [],
    },
  };
}

module.exports = { catalogModelPath, withCatalogModel };
