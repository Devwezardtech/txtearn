import mongoose from "mongoose";
import Message from "../models/Message.js";
import User from "../models/User.js";

export const getConversations = async (req, res, next) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const rows = await Message.aggregate([
      { $match: { $or: [{ from: userId }, { to: userId }] } },
      { $sort: { createdAt: -1 } },
      {
        $addFields: {
          otherUser: { $cond: [{ $eq: ["$from", userId] }, "$to", "$from"] },
          isIncoming: { $eq: ["$to", userId] },
        },
      },
      {
        $group: {
          _id: "$otherUser",
          lastMessage: { $first: "$content" },
          lastMessageAt: { $first: "$createdAt" },
          unreadCount: {
            $sum: {
              $cond: [{ $and: ["$isIncoming", { $eq: ["$readAt", null] }] }, 1, 0],
            },
          },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $limit: 50 },
      { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          user: { _id: "$user._id", username: "$user.username", avatar: "$user.avatar" },
          lastMessage: 1,
          lastMessageAt: 1,
          unreadCount: 1,
        },
      },
    ]);
    return res.json({ success: true, conversations: rows });
  } catch (err) {
    next(err);
  }
};

export const getMessagesWithUser = async (req, res, next) => {
  try {
    const myId = req.user.id;
    const otherId = req.params.userId;
    if (!mongoose.Types.ObjectId.isValid(otherId)) {
      return res.status(400).json({ success: false, message: "Invalid user id." });
    }
    const other = await User.findById(otherId).select("username avatar").lean();
    if (!other) return res.status(404).json({ success: false, message: "User not found." });

    const messages = await Message.find({
      $or: [
        { from: myId, to: otherId },
        { from: otherId, to: myId },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    await Message.updateMany({ from: otherId, to: myId, readAt: null }, { $set: { readAt: new Date() } });

    const io = req.app.get("io");
    if (io) io.to(`user:${otherId}`).emit("messages:read", { by: myId, with: myId });

    return res.json({ success: true, user: other, messages });
  } catch (err) {
    next(err);
  }
};

export const sendMessage = async (req, res, next) => {
  try {
    const from = req.user.id;
    const { to, content } = req.body || {};
    const text = String(content || "").trim();
    if (!mongoose.Types.ObjectId.isValid(to || "")) {
      return res.status(400).json({ success: false, message: "Invalid recipient." });
    }
    if (!text) return res.status(400).json({ success: false, message: "Message cannot be empty." });
    if (String(to) === String(from)) return res.status(400).json({ success: false, message: "Cannot message yourself." });

    const recipient = await User.findById(to).select("_id username avatar").lean();
    if (!recipient) return res.status(404).json({ success: false, message: "Recipient not found." });

    const msg = await Message.create({ from, to, content: text });
    const payload = {
      _id: msg._id,
      from: msg.from,
      to: msg.to,
      content: msg.content,
      readAt: msg.readAt,
      createdAt: msg.createdAt,
    };

    const io = req.app.get("io");
    if (io) {
      const event = { message: payload, fromUser: { _id: req.user.id, username: req.user.username } };
      io.to(`user:${to}`).emit("message:new", event);
      io.to(`user:${from}`).emit("message:new", event);
    }

    return res.status(201).json({ success: true, message: payload });
  } catch (err) {
    next(err);
  }
};
