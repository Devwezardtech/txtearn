import mongoose from "mongoose";

const readerRewardSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    mission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReaderMission",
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
      enum: ["pending", "available", "processing", "paid"],
      default: "pending",
      index: true,
    },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

readerRewardSchema.index({ user: 1, status: 1 });

export default mongoose.model("ReaderReward", readerRewardSchema);
