import Notification from "../models/Notification.js";

// GET /api/notifications/me
export const getMyNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const notifications = await Notification.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));
    const unread = await Notification.countDocuments({ user: req.user.id, isRead: false });
    return res.json({ success: true, notifications, unread });
  } catch (err) {
    next(err);
  }
};

// PUT /api/notifications/:notificationId/read
export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, user: req.user.id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }
    return res.json({ success: true, message: "Marked as read.", notification });
  } catch (err) {
    next(err);
  }
};

// PUT /api/notifications/me/read-all
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user.id, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
    return res.json({ success: true, message: "All notifications marked as read." });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/notifications/:notificationId
export const deleteNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndDelete({ _id: req.params.notificationId, user: req.user.id });
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }
    return res.json({ success: true, message: "Notification deleted." });
  } catch (err) {
    next(err);
  }
};
