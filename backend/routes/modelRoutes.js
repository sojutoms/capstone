const express = require("express");
const path = require("path");
const router = express.Router();
const { requireRole } = require("../middleware/auth");
const { generateModel, getModelStatus, getModelGlb } = require("../controllers/modelController");

const adminAuth = requireRole("admin", "owner");

router.post("/generate-3d-model", adminAuth, generateModel);
router.get("/model-status/:productId", adminAuth, getModelStatus);
router.get("/model-glb/:productId", getModelGlb);
router.get("/viewer3d", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "viewer3d", "index.html"));
});

module.exports = router;
