import mongoose from "mongoose";

const postViewSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
    // Post owner (denormalized for direct view -> owner association / analytics)
    postOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    // Logged-in viewer (only set for authenticated views; omitted for guests to preserve existing unique index)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    // Guest visitor identifier persisted in localStorage (only set for guest views)
    visitorId: {
      type: String,
      default: null,
    },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);

// One view per logged-in user per post (prevents refresh/revisit inflation for logged-in users)
postViewSchema.index({ post: 1, user: 1 }, { unique: true, partialFilterExpression: { user: { $exists: true } } });
// One view per guest visitor per post (prevents refresh/revisit inflation / invalid traffic signals)
postViewSchema.index(
  { post: 1, visitorId: 1 },
  { unique: true, partialFilterExpression: { visitorId: { $type: "string" } } }
);
postViewSchema.index({ post: 1, createdAt: -1 });

export default mongoose.model("PostView", postViewSchema);
