import Transaction from "../models/Transaction.js";

// GET /api/transactions/me
export const getMyTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const transactions = await Transaction.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));
    return res.json({ success: true, transactions });
  } catch (err) {
    next(err);
  }
};

// GET /api/transactions/:transactionId
export const getTransactionById = async (req, res, next) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.transactionId, user: req.user.id });
    if (!transaction) {
      return res.status(404).json({ success: false, message: "Transaction not found." });
    }
    return res.json({ success: true, transaction });
  } catch (err) {
    next(err);
  }
};
