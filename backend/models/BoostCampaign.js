import mongoose from "mongoose";

const boostCampaignSchema = new mongoose.Schema(
  {
    advertiser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    budget: {
      type: Number,
      required: true,
      min: 0,
    },
    spent: {
      type: Number,
      default: 0,
    },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["pending_payment", "active", "completed", "cancelled", "refunded"],
      default: "pending_payment",
      index: true,
    },
    durationDays: { type: Number, default: 1, min: 1 },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    refundAmount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

boostCampaignSchema.index({ advertiser: 1, status: 1 });
boostCampaignSchema.index({ status: 1, endDate: 1 });

export default mongoose.model("BoostCampaign", boostCampaignSchema);
