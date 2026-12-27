import express from "express";
import PlatformConfig from "../models/PlatformConfig.js";

const router = express.Router();

// Public site settings used by info pages.
router.get("/", async (req, res, next) => {
  try {
    let cfg = await PlatformConfig.findOne({ key: "platform" }).select("siteWebsite siteContactEmail");
    if (!cfg) cfg = await PlatformConfig.create({ key: "platform" });
    return res.json({
      success: true,
      settings: {
        siteWebsite: cfg.siteWebsite || "https://txtearn.com",
        siteContactEmail: cfg.siteContactEmail || "textearn@gmail.com",
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
