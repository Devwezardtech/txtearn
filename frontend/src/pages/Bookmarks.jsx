import { useEffect, useState } from "react";
import api from "../services/api";
import PostCard from "../components/PostCard";

const BookmarksPage = () => {
  const [bookmarkedPosts, setBookmarkedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/bookmarks/me");
        const posts = (res.data?.bookmarks || []).map((p) => ({ ...p, userBookmarked: true }));
        setBookmarkedPosts(posts);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load bookmarks.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="txt-card p-6 mb-6">
        <h2 className="text-xl font-bold text-txt-black mb-2">Bookmarks</h2>
        <p className="text-txt-gray">Your saved posts.</p>
      </div>

      {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

      {bookmarkedPosts.length === 0 ? (
        <div className="txt-empty-state">
          <div className="txt-empty-icon">🔖</div>
          <div>
            <div className="text-lg font-medium text-txt-black mb-1">No bookmarks yet</div>
            <div className="text-sm text-txt-gray">Bookmark posts to save them here.</div>
          </div>
        </div>
      ) : (
        <div>
          {bookmarkedPosts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
};

export default BookmarksPage;
