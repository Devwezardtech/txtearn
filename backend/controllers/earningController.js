import CreatorEarning from "../models/CreatorEarning.js";
import User from "../models/User.js";

// GET /api/earnings/me
export const getMyEarnings = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = { user: req.user.id };
    if (status) filter.status = status;
    const earnings = await CreatorEarning.find(filter).sort({ createdAt: -1 });
    const total = earnings.reduce((sum, e) => sum + (e.status === "finalized" || e.status === "paid" ? e.amount : 0), 0);
    return res.json({ success: true, earnings, totalFinalized: total });
  } catch (err) {
    next(err);
  }
};

// GET /api/earnings/:earningId
export const getEarningById = async (req, res, next) => {
  try {
    const earning = await CreatorEarning.findOne({ _id: req.params.earningId, user: req.user.id });
    if (!earning) {
      return res.status(404).json({ success: false, message: "Earning not found." });
    }
    return res.json({ success: true, earning });
  } catch (err) {
    next(err);
  }
};

// POST /api/earnings/finalize (admin)
export const finalizeEarnings = async (req, res, next) => {
  try {
    const result = await CreatorEarning.updateMany(
      { status: "pending" },
      { $set: { status: "finalized" } }
    );
    return res.json({ success: true, message: "Earnings finalized.", modifiedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
};
