import Payout from "../models/Payout.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import PlatformConfig from "../models/PlatformConfig.js";

// POST /api/payouts/request
export const requestPayout = async (req, res, next) => {
  try {
    const { amount, method } = req.body;
    const cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    const minWithdrawal = Number(cfg?.minimumWithdrawalAmount ?? 0);

    if (!amount || amount < minWithdrawal) {
      return res.status(400).json({
        success: false,
        message: `Minimum withdrawal is $${minWithdrawal}.`,
      });
    }

    if (!method || !["paymongo", "bank"].includes(method)) {
      return res.status(400).json({ success: false, message: "Invalid payout method." });
    }

    const wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet || wallet.balance < amount) {
      return res.status(400).json({ success: false, message: "Insufficient wallet balance." });
    }

    const payout = await Payout.create({
      user: req.user.id,
      wallet: wallet._id,
      amount,
      currency: wallet.currency,
      method,
      status: "pending",
    });

    return res.status(201).json({ success: true, message: "Payout requested.", payout });
  } catch (err) {
    next(err);
  }
};

// GET /api/payouts/me
export const getMyPayouts = async (req, res, next) => {
  try {
    const payouts = await Payout.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.json({ success: true, payouts });
  } catch (err) {
    next(err);
  }
};

// GET /api/payouts/:payoutId
export const getPayoutById = async (req, res, next) => {
  try {
    const payout = await Payout.findOne({ _id: req.params.payoutId, user: req.user.id });
    if (!payout) {
      return res.status(404).json({ success: false, message: "Payout not found." });
    }
    return res.json({ success: true, payout });
  } catch (err) {
    next(err);
  }
};

// POST /api/payouts/:payoutId/cancel
export const cancelPayout = async (req, res, next) => {
  try {
    const payout = await Payout.findOne({ _id: req.params.payoutId, user: req.user.id, status: "pending" });
    if (!payout) {
      return res.status(404).json({ success: false, message: "Payout not found or not cancellable." });
    }
    payout.status = "failed";
    await payout.save();
    return res.json({ success: true, message: "Payout cancelled." });
  } catch (err) {
    next(err);
  }
};

// POST /api/payouts/:payoutId/process (admin)
export const adminProcessPayout = async (req, res, next) => {
  try {
    const payout = await Payout.findById(req.params.payoutId);
    if (!payout) {
      return res.status(404).json({ success: false, message: "Payout not found." });
    }
    payout.status = "completed";
    payout.processedAt = new Date();
    await payout.save();
    return res.json({ success: true, message: "Payout processed.", payout });
  } catch (err) {
    next(err);
  }
};
