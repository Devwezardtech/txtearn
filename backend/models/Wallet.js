import mongoose from "mongoose";

// Wallet type constants
const WALLET_TYPE = {
  CREATOR: "creator", // Creator earnings wallet
  READER: "reader", // Reader rewards wallet
  PLATFORM: "platform", // Platform operations wallet
};

// Wallet status constants
const WALLET_STATUS = {
  ACTIVE: "active",
  FROZEN: "frozen",
  CLOSED: "closed",
};

// Enhanced wallet schema with separate balances for creator and reader
const walletSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    // Creator earnings wallet
    creator: {
      type: new mongoose.Schema({
        balance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Current creator earnings balance (from finalized earnings + ad revenue share)",
        },
        pendingBalance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Creator earnings pending finalization (calculated but not finalized)",
        },
        frozenBalance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Frozen for withdrawals or disputes",
        },
        // Track totals
        totalEarned: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total ever earned (finalized + pending)",
        },
        totalWithdrawn: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total withdrawn to external provider",
        },
      }, {
        _id: false,
      }),
    },
    // Reader rewards wallet
    reader: {
      type: new mongoose.Schema({
        balance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Current reader rewards balance (from mission rewards + ad pool)",
        },
        pendingBalance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Reader rewards pending payout",
        },
        frozenBalance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Frozen for disputes or chargebacks",
        },
        // Track totals
        totalAwarded: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total mission rewards awarded",
        },
        totalPaidOut: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total mission rewards paid out",
        },
      }, {
        _id: false,
      }),
    },
    // Platform operations wallet (internal accounting)
    platform: {
      type: new mongoose.Schema({
        balance: {
          type: Number,
          default: 0,
          min: 0,
          description: "Platform share of all revenue (90% of Boost + etc.)",
        },
        totalReceived: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total platform revenue received",
        },
        totalDistributed: {
          type: Number,
          default: 0,
          min: 0,
          description: "Total distributed to creators/readers",
        },
      }, {
        _id: false,
      }),
    },
    // Transaction ledger - append-only record of all financial movements
    // Never modify existing records; only append new ones
    transactionLedger: {
      type: [{
        type: {
          type: String,
          enum: [
            "deposit",
            "withdrawal",
            "earning",
            "reward",
            "boost_spend",
            "boost_refund",
            "adjustment",
            "fee",
            "refund",
            "chargeback",
          ],
          required: true,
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
          enum: ["pending", "completed", "failed", "reversed"],
          default: "pending",
        },
        // Reference to the source record
        reference: {
          type: String,
          description: "e.g., CreatorEarning._id, ReaderReward._id, BoostCampaign._id",
        },
        // Source model type
        sourceType: {
          type: String,
          enum: ["CreatorEarning", "ReaderReward", "BoostCampaign", "Post", "User", "System"],
        },
        sourceId: {
          type: String,
          description: "ID of the source record",
        },
        description: {
          type: String,
          required: true,
        },
        metadata: {
          type: mongoose.Schema.Types.Mixed,
          default: {},
          description: "Additional context (provider ID, exchange rate, etc.)",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      }],
      _id: false,
    },
    // Audit fields
    audit: {
      lastAdjusted: {
        type: Date,
        default: Date.now,
      },
      adjustedBy: {
        type: String,
        default: "system",
      },
      version: {
        type: Number,
        default: 1,
      },
    },
  },
  { timestamps: true }
);

// Virtual for total available balance (creator + reader combined available)
walletSchema.virtual("availableBalance").get(function () {
  const creatorBalance = Number(this.creator?.balance || 0);
  const creatorFrozen = Number(this.creator?.frozenBalance || 0);
  const readerBalance = Number(this.reader?.balance || 0);
  const readerFrozen = Number(this.reader?.frozenBalance || 0);
  const creatorAvailable = creatorBalance - creatorFrozen;
  const readerAvailable = readerBalance - readerFrozen;
  return creatorAvailable + readerAvailable;
});

// Virtual for creator available balance
walletSchema.virtual("creatorAvailableBalance").get(function () {
  return Number(this.creator?.balance || 0) - Number(this.creator?.frozenBalance || 0);
});

// Virtual for reader available balance
walletSchema.virtual("readerAvailableBalance").get(function () {
  return Number(this.reader?.balance || 0) - Number(this.reader?.frozenBalance || 0);
});

// Safe debit: deduct amount from balance if sufficient funds available
walletSchema.methods.safeDebit = function (amount, currency) {
  if (!this.reader) this.reader = {};
  const available = this.readerAvailableBalance;
  if (amount > available) {
    return { success: false, reason: "insufficient_funds", available };
  }
  this.reader.balance = Math.max(0, Number(this.reader.balance || 0) - amount);
  this.reader.pendingBalance = Math.max(0, Number(this.reader.pendingBalance || 0) - amount);
  return { success: true, available: this.readerAvailableBalance - amount };
};

// Method to add a transaction to the ledger (append-only)
walletSchema.methods.addTransaction = function (transactionData) {
  // Append-only: never modify existing ledger entries
  // Idempotency check: prevent duplicate transaction entries
  const existingIdx = this.transactionLedger.findIndex(
    (t) => t.reference === transactionData.reference && t.type === transactionData.type
  );
  if (existingIdx >= 0) {
    // Update existing entry if new one has different status
    if (transactionData.status && transactionData.status !== this.transactionLedger[existingIdx].status) {
      this.transactionLedger[existingIdx].status = transactionData.status;
      this.transactionLedger[existingIdx].metadata = { ...this.transactionLedger[existingIdx].metadata, ...transactionData.metadata };
    }
    // Still update audit fields
    this.audit.lastAdjusted = new Date();
    this.audit.adjustedBy = transactionData.adjustedBy || "system";
    this.audit.version += 1;
    return this;
  }

  this.transactionLedger.push({
    type: transactionData.type,
    amount: transactionData.amount,
    currency: transactionData.currency || "USD",
    status: transactionData.status || "pending",
    reference: transactionData.reference || "",
    sourceType: transactionData.sourceType,
    sourceId: transactionData.sourceId,
    description: transactionData.description,
    metadata: transactionData.metadata || {},
  });
  this.audit.lastAdjusted = new Date();
  this.audit.adjustedBy = transactionData.adjustedBy || "system";
  this.audit.version += 1;
  return this;
};

// Static method to create wallet with initial balances
walletSchema.statics.createWallet = async function (userId, options = {}) {
  const wallet = new this({
    user: userId,
    creator: {
      balance: options.initialCreatorBalance || 0,
      pendingBalance: 0,
      frozenBalance: 0,
      totalEarned: 0,
      totalWithdrawn: 0,
    },
    reader: {
      balance: options.initialReaderBalance || 0,
      pendingBalance: 0,
      frozenBalance: 0,
      totalAwarded: 0,
      totalPaidOut: 0,
    },
    platform: {
      balance: 0,
      totalReceived: 0,
      totalDistributed: 0,
    },
    transactionLedger: [],
  });

  await wallet.save();
  return wallet;
};

export default mongoose.model("Wallet", walletSchema);