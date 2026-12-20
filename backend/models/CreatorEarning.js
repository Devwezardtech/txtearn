import mongoose from "mongoose";

const creatorEarningSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "USD",
    },
    status: {
      type: String,
      enum: ["pending", "finalized", "paid"],
      default: "pending",
      index: true,
    },
    periodStart: { type: Date },
    periodEnd: { type: Date },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

creatorEarningSchema.index({ user: 1, status: 1 });
creatorEarningSchema.index({ createdAt: -1 });

export default mongoose.model("CreatorEarning", creatorEarningSchema);
