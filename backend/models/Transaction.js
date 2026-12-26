import mongoose from "mongoose";

// Transaction type constants
const TRANSACTION_TYPE = {
  // Creator earnings
  EARNING: "earning",
  EARNING_FINALIZED: "earning_finalized",
  EARNING_PAID: "earning_paid",
  // Reader rewards
  REWARD: "reward",
  REWARD_PAID: "reward_paid",
  // Boost payments
  BOOST_PAYMENT: "boost_payment",
  BOOST_SPEND: "boost_spend",
  BOOST_REFUND: "boost_refund",
  // Deposits and withdrawals
  DEPOSIT: "deposit",
  WITHDRAWAL: "withdrawal",
  WITHDRAWAL_INITIATED: "withdrawal_initiated",
  WITHDRAWAL_PROCESSING: "withdrawal_processing",
  WITHDRAWAL_COMPLETED: "withdrawal_completed",
  WITHDRAWAL_FAILED: "withdrawal_failed",
  // Adjustments and fees
  ADJUSTMENT: "adjustment",
  FEE: "fee",
  REFUND: "refund",
  CHARGEBACK: "chargeback",
  // Payment provider specific
  PAYMENT_PROVIDER: "payment_provider",
};

// Transaction status constants
const TRANSACTION_STATUS = {
  PENDING: "pending",
  COMPLETED: "completed",
  FAILED: "failed",
  REVERSED: "reversed",
  PROCESSING: "processing",
};

// Currency constants
const CURRENCY = {
  USD: "USD",
  PHP: "PHP", // Philippine Peso (TxtEarn primary)
};

// Wallet reference types
const WALLET_REF = {
  CREATOR_WALLET: "creator_wallet",
  READER_WALLET: "reader_wallet",
  PLATFORM_WALLET: "platform_wallet",
  USER_WALLET: "user_wallet",
};

// =====================
// Transaction Schema - Immutable append-only financial ledger
// =====================
const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // Which wallet this transaction affects
    wallet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
    },
    // Type of transaction
    type: {
      type: String,
      enum: [
        TRANSACTION_TYPE.EARNING,
        TRANSACTION_TYPE.EARNING_FINALIZED,
        TRANSACTION_TYPE.EARNING_PAID,
        TRANSACTION_TYPE.REWARD,
        TRANSACTION_TYPE.REWARD_PAID,
        TRANSACTION_TYPE.BOOST_PAYMENT,
        TRANSACTION_TYPE.BOOST_SPEND,
        TRANSACTION_TYPE.BOOST_REFUND,
        TRANSACTION_TYPE.DEPOSIT,
        TRANSACTION_TYPE.WITHDRAWAL,
        TRANSACTION_TYPE.WITHDRAWAL_INITIATED,
        TRANSACTION_TYPE.WITHDRAWAL_PROCESSING,
        TRANSACTION_TYPE.WITHDRAWAL_COMPLETED,
        TRANSACTION_TYPE.WITHDRAWAL_FAILED,
        TRANSACTION_TYPE.ADJUSTMENT,
        TRANSACTION_TYPE.FEE,
        TRANSACTION_TYPE.REFUND,
        TRANSACTION_TYPE.CHARGEBACK,
        TRANSACTION_TYPE.PAYMENT_PROVIDER,
      ],
      required: true,
      index: true,
    },
    // Amount involved
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    // Currency
    currency: {
      type: String,
      default: CURRENCY.USD,
    },
    // Current status
    status: {
      type: String,
      enum: [TRANSACTION_STATUS.PENDING, TRANSACTION_STATUS.COMPLETED, TRANSACTION_STATUS.FAILED, TRANSACTION_STATUS.REVERSED],
      default: TRANSACTION_STATUS.PENDING,
      index: true,
    },
    // Reference to the source record (idempotency protection)
    reference: {
      type: String,
      default: "",
      // e.g., CreatorEarning._id, ReaderReward._id, BoostCampaign._id, WithdrawalRequest._id
    },
    // Source model type for idempotency
    sourceType: {
      type: String,
      enum: [
        "CreatorEarning",
        "ReaderReward",
        "BoostCampaign",
        "WithdrawalRequest",
        "Post",
        "User",
        "System",
        "PaymentProvider",
      ],
    },
    // The user/wallet this directly affects
    affectedWalletRole: {
      type: String,
      enum: [WALLET_REF.CREATOR_WALLET, WALLET_REF.READER_WALLET, WALLET_REF.PLATFORM_WALLET],
    },
    // Description of the transaction
    description: {
      type: String,
      required: true,
    },
    // Metadata for provider-specific data, exchange rates, etc.
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Idempotency key - prevent duplicate processing
    idempotencyKey: {
      type: String,
      // Unique key combining user + type + amount + date context
    },
    // Provider-specific fields
    provider: {
      type: String,
      default: "",
    },
    providerReference: {
      type: String,
      default: "",
    },
    // Exchange rate if currency conversion
    exchangeRate: {
      type: Number,
      min: 0,
      default: 1,
    },
    // Fee amount if applicable
    feeAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for query performance
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ type: 1, status: 1 });
transactionSchema.index({ reference: 1 });
transactionSchema.index({ idempotencyKey: 1 });
transactionSchema.index({ provider: 1, status: 1 });

// Static method: Create a transaction with idempotency check
transactionSchema.statics.createTransaction = async function (
  transactionData
) {
  // Idempotency check: if a transaction with same idempotencyKey exists and is completed, return it
  if (transactionData.idempotencyKey) {
    const existing = await this.findOne({
      idempotencyKey: transactionData.idempotencyKey,
      status: TRANSACTION_STATUS.COMPLETED,
    });
    if (existing) {
      return existing;
    }
  }

  // Prevent duplicate transactions for same user+type+reference combo
  const existing = await this.findOne({
    user: transactionData.user,
    type: transactionData.type,
    reference: transactionData.reference,
    status: { $in: [TRANSACTION_STATUS.PENDING, TRANSACTION_STATUS.COMPLETED] },
  });

  if (existing) {
    // Update existing if status is pending and new one is completed
    if (existing.status === TRANSACTION_STATUS.PENDING && transactionData.status === TRANSACTION_STATUS.COMPLETED) {
      existing.status = TRANSACTION_STATUS.COMPLETED;
      existing.providerReference = transactionData.providerReference || existing.providerReference;
      existing.metadata = { ...existing.metadata, ...transactionData.metadata };
      await existing.save();
      return existing;
    }
    return existing; // Return existing, don't create duplicate
  }

  const transaction = new this(transactionData);
  await transaction.save();
  return transaction;
};

// Static method: Get transaction summary by user and type
transactionSchema.statics.getTransactionSummary = async function (userId, type) {
  return this.aggregate([
    { $match: { user: userId, type } },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalAmount: { $sum: "$amount" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
};

// Static method: Get all completed transactions for a user
transactionSchema.statics.getCompletedTransactions = async function (userId) {
  return this.find({
    user: userId,
    status: TRANSACTION_STATUS.COMPLETED,
  })
    .sort({ createdAt: -1 })
    .limit(100);
};

const TRANSACTION = mongoose.model("Transaction", transactionSchema);

export {
  TRANSACTION_TYPE,
  TRANSACTION_STATUS,
  CURRENCY,
  WALLET_REF,
};

export default TRANSACTION;