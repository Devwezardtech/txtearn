import Wallet from "../models/Wallet.js";

// GET /api/wallets/me
export const getMyWallet = async (req, res, next) => {
  try {
    let wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      wallet = await Wallet.create({ user: req.user.id, balance: 0, currency: "USD" });
    }
    return res.json({ success: true, wallet });
  } catch (err) {
    next(err);
  }
};

// POST /api/wallets/credit (demo / admin only in production)
export const creditWallet = async (req, res, next) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: "Valid amount required." });
    }
    let wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      wallet = await Wallet.create({ user: req.user.id, balance: 0, currency: "USD" });
    }
    wallet.balance += amount;
    await wallet.save();
    return res.json({ success: true, message: "Wallet credited.", wallet });
  } catch (err) {
    next(err);
  }
};

// POST /api/wallets/debit
export const debitWallet = async (req, res, next) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: "Valid amount required." });
    }
    const wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet || wallet.balance < amount) {
      return res.status(400).json({ success: false, message: "Insufficient balance." });
    }
    wallet.balance -= amount;
    await wallet.save();
    return res.json({ success: true, message: "Wallet debited.", wallet });
  } catch (err) {
    next(err);
  }
};
