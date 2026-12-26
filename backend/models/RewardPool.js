import mongoose from "mongoose";

const rewardPoolSchema = new mongoose.Schema(
  {
    // Funded from 10% of finalized Boost revenue
    fundedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Total amount currently reserved/claimed across all users
    reservedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Period tracking
    periodStart: { type: Date, default: Date.now },
    periodEnd: { type: Date },
  },
  { timestamps: true }
);

// Ensure only one pool document per period (by default)
rewardPoolSchema.index({ periodStart: 1, periodEnd: 1 }, { unique: true });

// Atomic reservation: attempt to reserve amount, return success/failure
rewardPoolSchema.methods.reserveFunds = async function (amount) {
  // Check if sufficient funds available
  const available = this.fundedAmount - this.reservedAmount;
  if (amount > available) {
    return { success: false, available };
  }

  // Atomically reserve funds
  this.reservedAmount += amount;
  await this.save();
  return { success: true, reserved: amount, available: this.fundedAmount - this.reservedAmount };
};

rewardPoolSchema.methods.releaseFunds = async function (amount) {
  // Release reserved funds (for reversals/refunds)
  if (amount > this.reservedAmount) {
    amount = this.reservedAmount;
  }
  this.reservedAmount -= amount;
  await this.save();
  return this.reservedAmount;
};

export default mongoose.model("RewardPool", rewardPoolSchema);