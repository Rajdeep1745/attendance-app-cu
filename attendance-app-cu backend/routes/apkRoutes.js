const express = require("express");
const {
  getLatestApk,
  downloadLatestApk,
} = require("../controllers/apkController");

const router = express.Router();

router.get("/latest", getLatestApk);
router.get("/download", downloadLatestApk);

module.exports = router;
