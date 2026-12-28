import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const PostForm = ({ onPostCreated, costInfo }) => {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [limitInfo, setLimitInfo] = useState(costInfo || null);

  useEffect(() => {
    if (costInfo?.postCharacterLimit) {
      setLimitInfo(costInfo);
      return;
    }
    let mounted = true;
    api.get("/posts/cost-info").then((res) => {
      if (mounted && res.data) setLimitInfo(res.data);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [costInfo?.postCharacterLimit, costInfo?.freePostsPerWindow]);

  const maxLen = Number((limitInfo || costInfo)?.postCharacterLimit) > 0
    ? Number((limitInfo || costInfo).postCharacterLimit)
    : 50;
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

  const avatarLetter = (user?.displayName || user?.username || "U").charAt(0).toUpperCase();

  return (
    <div className="bg-white">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-3 items-start">
          <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center text-txt-black font-bold text-sm shrink-0">
            {user?.avatar ? (
              <img src={user.avatar} alt={user?.displayName || user?.username || "User"} className="w-full h-full object-cover" />
            ) : (
              avatarLetter
            )}
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's happening?"
            maxLength={maxLen}
            className="flex-grow min-h-[90px] p-3 rounded-xl text-txt-dark bg-white focus:outline-none resize-none"
          />
        </div>
        <div className="flex justify-between items-center text-xs text-txt-gray">
          <span>{(limitInfo || costInfo) && (limitInfo || costInfo).nextPostCost > 0 ? <span className="text-red-600 font-semibold">₱{(limitInfo || costInfo).nextPostCost} post fee applies</span> : ""}</span>
          <button
            type="submit"
            disabled={submitting || content.trim().length === 0 || remaining < 0}
            className="btn-primary px-5"
          >
            {submitting ? "Posting..." : "Post"}
          </button>
        </div>
        {error && (
          <div className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded">{error}</div>
        )}
      </form>
    </div>
  );
};

export default PostForm;
