import { useState } from "react";
import api from "../services/api";

const PostForm = ({ onPostCreated, costInfo }) => {
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const maxLen = 50;
  const remaining = maxLen - content.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post("/posts", { content, mediaUrls: [] });
      if (res.data.success) {
        setContent("");
        onPostCreated(res.data.post);
      } else {
        setError(res.data.message || "Failed to create post");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create post. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card p-5">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-txt-gray flex items-center justify-center text-txt-black font-bold text-sm">
            {content.charAt(0).toUpperCase()}
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's happening? (max 50 characters)"
            maxLength={maxLen}
            className="flex-grow min-h-[80px] p-3 border border-txt-gray rounded-lg text-txt-dark focus:outline-none focus:ring-2 focus:ring-brand-accent resize-none"
          />
        </div>
        <div className="flex justify-between items-center text-xs text-txt-gray">
          <span>{remaining} characters left</span>
          {costInfo && costInfo.nextPostCost > 0 && (
            <span className="text-red-600 font-semibold">₱{costInfo.nextPostCost} post fee applies</span>
          )}
        </div>
        {error && (
          <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{error}</div>
        )}
        <button
          type="submit"
          disabled={submitting || content.trim().length === 0 || remaining < 0}
          className="btn-primary w-full"
        >
          {submitting ? "Posting..." : "Post"}
        </button>
      </form>
    </div>
  );
};

export default PostForm;
