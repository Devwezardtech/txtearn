import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import WithdrawalRequest from "../models/WithdrawalRequest.js";
import PlatformConfig from "../models/PlatformConfig.js";
import { logger } from "../utils/logger.js";
import { getIO } from "../config/socket.js";

// Withdrawal configuration
const WITHDRAWAL_CONFIG = {
  // Minimum withdrawal amount (admin-configurable; 0 = no minimum)
  minimumWithdrawalAmount: 0,
  // Supported currencies
  supportedCurrencies: ["USD", "PHP"],
  // Default currency if none specified
  defaultCurrency: "USD",
  // Provider processing settings
  processingDays: 3, // Estimated provider processing days
  // Fee settings
  withdrawalFeePercent: 0, // 0% for now; configurable per provider
};

// =====================
// POST /api/withdrawals/request - Request a withdrawal
// =====================
export const requestWithdrawal = async (req, res, next) => {
  try {
    const { amount, currency, payoutDetails } = req.body;
    const userId = req.user.id;

    const cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    const minAmount = Number(cfg?.minimumWithdrawalAmount ?? WITHDRAWAL_CONFIG.minimumWithdrawalAmount);
    const withdrawAmount = Number(amount || 0);

    if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0) {
      return res.status(400).json({ success: false, message: "Invalid withdrawal amount." });
    }
    if (withdrawAmount < minAmount) {
      return res.status(400).json({ success: false, message: `Minimum withdrawal amount is $${minAmount}.`, minimumAmount: minAmount });
    }

    let wallet = await Wallet.findOne({ user: userId });
    if (!wallet) {
      wallet = await Wallet.create({ user: userId });
    }

    const availableBalance = wallet.availableBalance;
    const isManualGcash = String(payoutDetails?.provider || "").toLowerCase() === "gcash";

    // Manual GCash flow: do not block on wallet-balance mismatch (earnings may be view/estimate-based).
    if (!isManualGcash && withdrawAmount > availableBalance) {
      return res.status(400).json({ success: false, message: "Insufficient available balance.", availableBalance, requested: withdrawAmount });
    }

    const pendingWithdrawal = await WithdrawalRequest.findOne({ user: userId, status: "pending" });
    if (pendingWithdrawal) {
      return res.status(400).json({ success: false, message: "A withdrawal request is already pending. Please wait for it to process." });
    }

    const withdrawalRequest = await WithdrawalRequest.create({
      user: userId,
      amount: withdrawAmount,
      currency: currency || WITHDRAWAL_CONFIG.defaultCurrency,
      payoutDetails: payoutDetails || {},
      status: "pending",
    });

    try {
      await wallet.addTransaction({
        type: "withdrawal_initiated",
        amount: withdrawAmount,
        currency: "USD",
        status: "pending",
        reference: withdrawalRequest._id.toString(),
        sourceType: "WithdrawalRequest",
        sourceId: withdrawalRequest._id.toString(),
        description: `Withdrawal request - $${withdrawAmount} USD`,
        metadata: { withdrawalRequestId: withdrawalRequest._id, availableBalance, userId, provider: payoutDetails?.provider || "" },
        adjustedBy: "system",
      });
    } catch (ledgerErr) {
      logger.warn("Withdrawal ledger entry failed:", ledgerErr?.message || ledgerErr);
    }

    // For non-manual flows, reserve wallet balance. Manual GCash is confirmed by admin after transfer.
    if (!isManualGcash) {
      wallet.reader.pendingBalance = (wallet.reader.pendingBalance || 0) + withdrawAmount;
      wallet.reader.balance = Math.max(0, (wallet.reader.balance || 0) - withdrawAmount);
      await wallet.save();
    }

    logger.info(`Withdrawal request created: ${withdrawalRequest._id} by user ${userId} ${withdrawAmount}`);
    try {
      const io = getIO();
      const payload = { userId: String(userId), withdrawalId: String(withdrawalRequest._id), status: "pending" };
      io.to(`user:${String(userId)}`).emit("withdrawal:updated", payload);
      io.emit("admin:withdrawal:updated", payload);
    } catch {}
    return res.json({ success: true, message: "Withdrawal request created.", withdrawalRequest, availableBalance, nextSteps: "Admin review and provider processing required." });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/withdrawals/me - Get user's withdrawal requests
// =====================
export const getMyWithdrawals = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter = { user: req.user.id };
    if (status) filter.status = status;

    const withdrawals = await WithdrawalRequest.find(filter)
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await WithdrawalRequest.countDocuments(filter);

    return res.json({
      success: true,
      withdrawals,
      summary: {
        total,
        pending: withdrawals.filter((w) => w.status === "pending").length,
        processing: withdrawals.filter((w) => w.status === "processing").length,
        completed: withdrawals.filter((w) => w.status === "completed").length,
        failed: withdrawals.filter((w) => w.status === "failed").length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/withdrawals/:withdrawalId - Get specific withdrawal
// =====================
export const getWithdrawalById = async (req, res, next) => {
  try {
    const withdrawal = await WithdrawalRequest.findOne({
      _id: req.params.withdrawalId,
      user: req.user.id,
    });

    if (!withdrawal) {
      return res.status(404).json({ success: false, message: "Withdrawal request not found." });
    }

    return res.json({ success: true, withdrawal });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/withdrawals/:withdrawalId/process - Process withdrawal (admin)
// =====================
export const processWithdrawal = async (req, res, next) => {
  try {
    const withdrawal = await WithdrawalRequest.findById(req.params.withdrawalId);

    if (!withdrawal) {
      return res.status(404).json({ success: false, message: "Withdrawal request not found." });
    }

    if (withdrawal.status !== "pending") {
      return res.status(400).json({ success: false, message: "Withdrawal already processed." });
    }

    const wallet = await Wallet.findOne({ user: withdrawal.user });

    // Calculate fee
    const feeAmount = 0; // 0% fee for now; configurable
    const netAmount = withdrawal.amount - feeAmount;

    // Update withdrawal status
    withdrawal.status = "processing";
    await withdrawal.save();

    // Record transaction ledger
    await wallet.addTransaction({
      type: "withdrawal_processing",
      amount: withdrawal.amount,
      currency: withdrawal.currency,
      status: "processing",
      reference: withdrawal._id.toString(),
      sourceType: "WithdrawalRequest",
      sourceId: withdrawal._id.toString(),
      description: `Withdrawal processing — $${withdrawal.amount} ${withdrawal.currency}`,
      metadata: {
        withdrawalId: withdrawal._id,
        feeAmount,
        netAmount,
      },
      adjustedBy: "admin",
    });

    // In production, this would call the payment provider (PayMongo/bank)
    // For now, simulate successful processing after admin review
    // TODO: Integrate with real payment provider

    // Update wallet balances
    // Deduct from reader pending balance
    if (wallet.reader) {
      wallet.reader.pendingBalance = Math.max(0, (wallet.reader.pendingBalance || 0) - withdrawal.amount);
      wallet.reader.balance = Math.max(0, (wallet.reader.balance || 0) - withdrawal.amount);
      wallet.reader.totalPaidOut = (wallet.reader.totalPaidOut || 0) + withdrawal.amount;
    }

    // Update platform balance (platform share reduced)
    if (wallet.platform) {
      wallet.platform.balance = Math.max(0, (wallet.platform.balance || 0) - netAmount);
      wallet.platform.totalDistributed = (wallet.platform.totalDistributed || 0) + withdrawal.amount;
    }

    // Mark withdrawal as completed
    withdrawal.status = "completed";
    withdrawal.processedAt = new Date();
    await withdrawal.save();

    // Record completed transaction
    await wallet.addTransaction({
      type: "withdrawal_completed",
      amount: withdrawal.amount,
      currency: withdrawal.currency,
      status: "completed",
      reference: withdrawal._id.toString(),
      sourceType: "WithdrawalRequest",
      sourceId: withdrawal._id.toString(),
      description: `Withdrawal completed — $${withdrawal.amount} ${withdrawal.currency}`,
      metadata: {
        withdrawalId: withdrawal._id,
        netAmount,
        feeAmount,
        processedAt: withdrawal.processedAt,
      },
      adjustedBy: "admin",
    });

    logger.info(
      `Withdrawal completed: ${withdrawal._id} by user ${withdrawal.user} $${withdrawal.amount}`
    );

    return res.json({
      success: true,
      message: "Withdrawal processed successfully.",
      withdrawal,
      netAmount,
      feeAmount,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/withdrawals/:withdrawalId/fail - Mark withdrawal as failed (admin)
// =====================
export const failWithdrawal = async (req, res, next) => {
  try {
    const withdrawal = await WithdrawalRequest.findById(req.params.withdrawalId);

    if (!withdrawal) {
      return res.status(404).json({ success: false, message: "Withdrawal request not found." });
    }

    if (withdrawal.status !== "pending" && withdrawal.status !== "processing") {
      return res.status(400).json({ success: false, message: "Withdrawal status cannot be changed." });
    }

    const wallet = await Wallet.findOne({ user: withdrawal.user });

    // Update withdrawal status
    withdrawal.status = "failed";
    await withdrawal.save();

    // Record failed transaction
    await wallet.addTransaction({
      type: "withdrawal_failed",
      amount: withdrawal.amount,
      currency: withdrawal.currency,
      status: "failed",
      reference: withdrawal._id.toString(),
      sourceType: "WithdrawalRequest",
      sourceId: withdrawal._id.toString(),
      description: `Withdrawal failed — $${withdrawal.amount} ${withdrawal.currency}`,
      metadata: {
        withdrawalId: withdrawal._id,
        failureReason: req.body?.failureReason || "Provider failure",
      },
      adjustedBy: "system",
    });

    // Release frozen balance back to available (only if withdrawal is pending or processing)
    // Restore funds exactly once — do not double-add if already released
    if (wallet.reader && (withdrawal.status === "pending" || withdrawal.status === "processing")) {
      // Only restore funds if not already completed/refunded
      wallet.reader.pendingBalance = Math.max(0, wallet.reader.pendingBalance - withdrawal.amount);
      wallet.reader.balance = Math.max(0, wallet.reader.balance + withdrawal.amount);
    }

    logger.info(`Withdrawal failed: ${withdrawal._id} by user ${withdrawal.user}`);

    return res.json({
      success: true,
      message: "Withdrawal marked as failed.",
      withdrawal,
    });
  } catch (err) {
    next(err);
  }
};