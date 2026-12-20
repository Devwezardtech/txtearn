import mongoose from "mongoose";

const adImpressionSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BoostCampaign",
    },
    revenue: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: "USD",
    },
    servedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

adImpressionSchema.index({ post: 1, createdAt: -1 });
adImpressionSchema.index({ campaign: 1, createdAt: -1 });

export default mongoose.model("AdImpression", adImpressionSchema);
