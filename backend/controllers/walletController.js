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

// POST /api/wallets/credit - Credit wallet with payment verification
// In production, this would be called by a verified payment-provider webhook
// with a secret token/hash. For now, only admin can credit wallet.
// Ordinary users cannot credit their own wallet via this endpoint.
export const creditWallet = async (req, res, next) => {
  try {
    const { amount, providerTxId, currency } = req.body;

    // Validate amount
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: "Valid amount required." });
    }

    // Security: Only admin can credit wallet
    // In production, payment-provider webhooks would use secret token validation
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can credit wallet." });
    }

    // Check for duplicate deposit via transaction reference
    const existingTxn = await Wallet.findOne({
      "transactionLedger.reference": providerTxId,
      "transactionLedger.type": "deposit",
    });
    if (existingTxn) {
      return res.status(409).json({ success: false, message: "Duplicate deposit detected." });
    }

    let wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      wallet = await Wallet.create({ user: req.user.id, balance: 0, currency: currency || "USD" });
    }

    // Credit wallet balance
    wallet.balance += amount;
    await wallet.save();

    // Record transaction ledger entry
    wallet.addTransaction({
      type: "deposit",
      amount,
      currency: currency || "USD",
      status: "completed",
      reference: providerTxId || "",
      sourceType: "System",
      sourceId: "",
      description: `Deposit — $${amount} ${currency || "USD"}`,
      metadata: {
        providerTxId,
        creditedBy: req.user.id,
      },
      adjustedBy: "admin",
    });

    logger.info(`Wallet credited: $${amount} by admin ${req.user.id}`);

    return res.json({
      success: true,
      message: "Wallet credited.",
      wallet,
    });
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
