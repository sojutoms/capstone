const path = require("path");

// Match both ID and colorway so reused IDs cannot show the wrong shoe.
const shoes = new Map([
  [2, ["nike-kobe-8-protro-university-red"]],
  [3, ["travis-scott-x-jordan-jumpman-jack-sail"]],
  [4, ["adidas-ultra-boost-4d-triple-black"]],
  [5, ["air-jordan-5-tokyo"]],
  [6, ["nike-kobe-8-protro-venice-beach"]],
  [7, ["adidas-harden-vol-4-blue"]],
  [8, ["puma-x-pokemon-mostro-espeon-sneakers"]],
  [10, ["all-pro-nitro-2"]],
  [12, ["puma-x-vandythepink-suede"]],
  [13, ["lamelo-ball-lafrance-bright-lights"]],
  [15, ["adidas-dame-8-red"]],
  [25, ["new-balance-550-red"]],
  [31, ["new-balance-992-made-in-usa-gold-brown-white"]],
  [32, ["joe-freshgoods-x-new-balance-992-aged-well"]],
  [33, ["bodega-new-balance-574-legacy-7"]],
  [34, ["new-balance-550-golf-whitegreen"]],
  [54, ["nike-air-zoom-pegasus-36-gun-smoke"]],
  [55, ["on-cloud-monster-rose-pink-cork"]],
  [56, ["nike-air-max-270-light-bone"]],
  [57, ["nike-dunk-low-wear-and-tear"]],
  [58, ["nike-air-force-1-07-lv8-2-have-a-nike-day"]],
  [59, ["nike-air-force-1-low-07-white-monarch", "nike-air-force-1-low-white-monarch.glb"]],
  [60, ["new-balance-574-legacy-navy-angora", "new-balance-574-legacy-navy-angora.glb"]],
  [61, ["puma-x-tmc-suede-status-symbol", "puma-tmc-suede-status-symbol.glb"]],
  // These four listings have no photography. Ultraboost Light uses an estimated black/white colorway.
  [76, ["nike-dunk-low-panda"]],
  [77, ["nike-air-force-1-white"]],
  [78, ["adidas-samba-og-white"]],
  [79, ["adidas-ultraboost-light"]],
]);

const collectibles = new Map([
  [26, ["popanimation-aat2-fievelmousekewitz-pop-glam-1", "pop-fievel-mousekewitz.glb"]],
  [27, ["at-marshalllee-pop-glam-1", "pop-marshall-lee.glb"]],
  [28, ["csmreze-reze-pop-glam-1", "pop-reze.glb"]],
  [29, ["csmreze-angeldevil-pop-glam-1", "pop-angel-devil.glb"]],
  [30, ["csmreze-bomb-pop-glam-1", "pop-bomb.glb"]],
]);

function catalogModelPath(product) {
  const category = product?.category || "shoes";
  if (category !== "shoes" && category !== "collectibles") return null;
  const catalog = category === "collectibles" ? collectibles : shoes;
  const entry = catalog.get(Number(product?.id));
  if (!entry) return null;
  const name = String(product.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const [expectedName, file = expectedName + ".glb"] = entry;
  return name === expectedName ? path.join(__dirname, "../public/models", file) : null;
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
