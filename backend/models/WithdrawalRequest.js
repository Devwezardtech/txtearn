import mongoose from "mongoose";

// Withdrawal status constants
const WITHDRAWAL_STATUS = {
  PENDING: "pending",
  PROCESSING: "processing",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
};

// Withdrawal method constants
const WITHDRAWAL_METHOD = {
  PAYMONGO: "paymongo",
  BANK_TRANSFER: "bank_transfer",
  PAYPAL: "paypal",
  CRYPTO: "crypto",
};

// =====================
// Withdrawal Request Schema
// =====================
const withdrawalRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // withdrawal amount and currency
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ["USD", "PHP"],
      default: "USD",
    },
    // Payout details - provider-specific
    payoutDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      // For bank: { accountNumber, bankName, routingNumber, accountName }
      // For paymongo: { email, phone }
      // For paypal: { email }
    },
    // Current status
    status: {
      type: String,
      enum: [WITHDRAWAL_STATUS.PENDING, WITHDRAWAL_STATUS.PROCESSING, WITHDRAWAL_STATUS.COMPLETED, WITHDRAWAL_STATUS.FAILED, WITHDRAWAL_STATUS.CANCELLED],
      default: WITHDRAWAL_STATUS.PENDING,
    },
    // When status changed
    processedAt: {
      type: Date,
    },
    // Failure reason if applicable
    failureReason: {
      type: String,
      default: "",
    },
    // Admin notes
    adminNotes: {
      type: String,
      default: "",
    },
    // Timestamps
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Indexes
withdrawalRequestSchema.index({ user: 1, status: 1 });
withdrawalRequestSchema.index({ createdAt: -1 });

export default mongoose.model("WithdrawalRequest", withdrawalRequestSchema);