import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { getIO } from "../config/socket.js";

const buildMessage = (actorName, type, data = {}) => {
  const name = actorName || "Someone";
  switch (type) {
    case "like":
      if (data.commentId) return `${name} liked your comment.`;
      return `${name} liked your post.`;
    case "comment":
      if (data.parentCommentId) return `${name} replied to your comment.`;
      return `${name} commented on your post.`;
    case "repost": return `${name} reposted your post.`;
    case "bookmark": return `${name} saved your post.`;
    case "follow": return `${name} followed you.`;
    case "post": return `${name} posted something new.`;
    default: return `${name} updated your post.`;
  }
};

export const notifyUser = async ({ userId, actorId, type, title, message, data = {} }) => {
  try {
    if (!userId) return null;
    if (actorId && String(userId) === String(actorId)) return null;

    let actorName = data.actorName;
    if (!actorName && actorId) {
      const actor = await User.findById(actorId).select("username displayName");
      actorName = actor?.displayName || actor?.username || "Someone";
    }

    const finalMessage = message || buildMessage(actorName, type, { ...data, actorId, actorName });
    const notification = await Notification.create({
      user: userId,
      type,
      title,
      message: finalMessage,
      data: { ...data, actorId, actorName },
    });

    try {
      const io = getIO();
      io.to(`user:${String(userId)}`).emit("notification:new", notification);
    } catch {
      // socket not initialized; DB notification still created
    }

    return notification;
  } catch {
    // notification failure should not break main action
    return null;
  }
};
