import mongoose from "mongoose";

const platformConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "platform" },
    adPayPer100kViewsUsd: { type: Number, default: 1 }, // $ per 100k ad/sponsored views
    creatorSharePercent: { type: Number, default: 60 },
    platformSharePercent: { type: Number, default: 40 },
    adsPreviewEnabled: { type: Boolean, default: false }, // admin-only temporary ads layout preview
    minimumWithdrawalAmount: { type: Number, default: 1 },
    payoutIntervalDays: { type: Number, default: 7 }, // 7 weekly, 15, 30
    boostStartingDailyBudget: { type: Number, default: 0.29 },
    maxBoostedPostsPerDay: { type: Number, default: 5 },
    siteWebsite: { type: String, default: "https://txtearn.com" },
    siteContactEmail: { type: String, default: "textearn@gmail.com" },
  },
  { timestamps: true }
);

export default mongoose.model("PlatformConfig", platformConfigSchema);
