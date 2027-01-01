import PlatformAdView from "../models/PlatformAdView.js";
import PlatformConfig from "../models/PlatformConfig.js";

export const getAdsConfig = async (req, res) => {
  try {
    let cfg = await PlatformConfig.findOne({ key: "platform" });
    if (!cfg) cfg = await PlatformConfig.create({ key: "platform" });
    return res.json({
      success: true,
      config: {
        adsPreviewEnabled: !!cfg.adsPreviewEnabled,
        siteWebsite: cfg.siteWebsite || "https://txtearn.vercel.app",
        siteContactEmail: cfg.siteContactEmail || "support@txtearn.app",
      },
    });
  } catch (err) {
    return res.json({
      success: true,
      config: {
        adsPreviewEnabled: false,
        siteWebsite: "https://txtearn.vercel.app",
        siteContactEmail: "support@txtearn.app",
      },
    });
  }
};

export const recordPlatformAdView = async (req, res) => {
  try {
    const slotKey = String(req.body?.slotKey || "").slice(0, 100);
    const page = String(req.body?.page || "home-feed").slice(0, 50);
    const viewerUser = req.user?.id || null;
    const viewerIp = (req.headers["x-forwarded-for"]?.toString().split(",")[0] || req.ip || "").slice(0, 100);
    const userAgent = String(req.headers["user-agent"] || "").slice(0, 200);
    const isPreview = !!req.body?.isPreview;

    await PlatformAdView.create({ slotKey, page, viewerUser: viewerUser || null, viewerIp, userAgent, isPreview });
    return res.json({ success: true });
  } catch (err) {
    // do not break feed/ad display
    return res.status(200).json({ success: false });
  }
};
