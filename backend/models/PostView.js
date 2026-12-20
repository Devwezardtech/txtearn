import mongoose from "mongoose";

const postViewSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);

postViewSchema.index({ post: 1, user: 1 }, { unique: true, partialFilterExpression: { user: { $exists: true } } });
postViewSchema.index({ post: 1, createdAt: -1 });

export default mongoose.model("PostView", postViewSchema);
