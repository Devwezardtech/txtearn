import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: [true, "Content is required"],
      trim: true,
      maxlength: [50, "Content cannot exceed 50 characters"],
    },
    mediaUrls: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 4,
        message: "A post can have at most 4 media items",
      },
    },
    isBoosted: {
      type: Boolean,
      default: false,
    },
    boostCampaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BoostCampaign",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    viewsCount: { type: Number, default: 0 },
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    repostsCount: { type: Number, default: 0 },
    bookmarksCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

postSchema.index({ user: 1, createdAt: -1 });
postSchema.index({ createdAt: -1 });
postSchema.index({ isBoosted: 1 });
postSchema.index({ "content": "text" });

export default mongoose.model("Post", postSchema);
