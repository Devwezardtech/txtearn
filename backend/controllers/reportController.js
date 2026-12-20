import Report from "../models/Report.js";
import User from "../models/User.js";

// POST /api/reports
export const createReport = async (req, res, next) => {
  try {
    const { reportedUser, reportedPost, reason, description } = req.body;
    const report = await Report.create({
      reporter: req.user.id,
      reportedUser: reportedUser || null,
      reportedPost: reportedPost || null,
      reason,
      description: description || "",
    });
    return res.status(201).json({ success: true, message: "Report submitted.", report });
  } catch (err) {
    next(err);
  }
};

// GET /api/reports/me
export const getMyReports = async (req, res, next) => {
  try {
    const reports = await Report.find({ reporter: req.user.id }).sort({ createdAt: -1 });
    return res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
};

// GET /api/reports (admin)
export const getAllReports = async (req, res, next) => {
  try {
    const reports = await Report.find()
      .populate("reporter", "username")
      .populate("reviewedBy", "username")
      .sort({ createdAt: -1 });
    return res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
};

// POST /api/reports/:reportId/review (admin)
export const reviewReport = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!["reviewed", "dismissed", "actioned"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status." });
    }
    const report = await Report.findByIdAndUpdate(
      req.params.reportId,
      { status, reviewedBy: req.user.id, reviewedAt: new Date() },
      { new: true }
    );
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found." });
    }
    return res.json({ success: true, message: "Report reviewed.", report });
  } catch (err) {
    next(err);
  }
};
