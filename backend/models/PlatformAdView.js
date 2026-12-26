import mongoose from "mongoose";

const platformAdViewSchema = new mongoose.Schema(
  {
    slotKey: { type: String, default: "" }, // feed slot identifier
    page: { type: String, default: "home-feed" },
    viewerUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    viewerIp: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    isPreview: { type: Boolean, default: false }, // true = preview layout view, false = real ad view
  },
  { timestamps: true }
);

platformAdViewSchema.index({ createdAt: -1 });
platformAdViewSchema.index({ slotKey: 1, createdAt: -1 });

export default mongoose.model("PlatformAdView", platformAdViewSchema);
