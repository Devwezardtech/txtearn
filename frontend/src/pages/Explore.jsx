import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const ExplorePage = () => {
  const { user } = useAuth();
  const [trends, setTrends] = useState([]);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch trending topics (hashtags from popular posts)
  const fetchTrending = async () => {
    try {
      const res = await api.get("/feed/trending?limit=10");
      // Extract hashtags from post content
      const hashtags = new Set();
      (res.data.posts || []).forEach((post) => {
        const matches = post.content.match(/#\w+/g);
        if (matches) matches.forEach((m) => hashtags.add(m));
      });
      setTrends(Array.from(hashtags).slice(0, 10));
    } catch (err) {
      console.error("Failed to fetch trending:", err);
      // Fallback mock data
      setTrends(["#TxtEarn", "#FirstPost", "#Share", "#Connect", "#Earn"]);
    }
  };

  // Fetch suggested users
  const fetchSuggestedUsers = async () => {
    try {
      const res = await api.get("/users/search?q=");
      // The searchUsers endpoint returns users matching the query;
      // with empty query, we'll get recent active users
      const data = res.data;
      if (data && data.users) {
        setUsers(data.users.slice(0, 6));
      } else {
        setUsers([]);
      }
    } catch (err) {
      console.error("Failed to fetch suggested users:", err);
      // Fallback mock data
      setUsers([
        { username: "bob", displayName: "Bob", avatar: "" },
        { username: "carol", displayName: "Carol", avatar: "" },
        { username: "dave", displayName: "Dave", avatar: "" },
        { username: "eve", displayName: "Eve", avatar: "" },
        { username: "frank", displayName: "Frank", avatar: "" },
        { username: "grace", displayName: "Grace", avatar: "" },
      ]);
    }
  };

  // Fetch recommended/posts from explore
  const fetchExplorePosts = async () => {
    try {
      const res = await api.get("/feed/recommended?limit=10");
      setPosts(res.data.posts || []);
    } catch (err) {
      console.error("Failed to fetch explore posts:", err);
      setPosts([]);
    }
  };

  useEffect(() => {
    const load = async () => {
      await Promise.all([fetchTrending(), fetchSuggestedUsers(), fetchExplorePosts()]);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="txt-card p-6 mb-8">
        <h2 className="text-xl font-bold text-txt-black mb-2">Explore</h2>
        <p className="text-txt-gray">Discover trending topics and new accounts.</p>
      </div>

      {/* Trending topics */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Trending</h3>
        <div className="flex gap-2 flex-wrap">
          {trends.length > 0 ? (
            trends.map((tag, i) => (
              <span
                key={i}
                className="txt-badge txt-badge-primary"
              >
                {tag}
              </span>
            ))
          ) : (
            <div className="txt-empty-state">
              <div className="txt-empty-icon">
                <svg
                  className="w-8 h-8 text-txt-gray"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8H10z" />
                </svg>
              </div>
              <div>
                <div className="text-lg font-medium text-txt-black mb-1">No trends yet</div>
                <div className="text-sm text-txt-gray">Be the first to post and trend.</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Suggested users */}
      <div>
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Suggested for you</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {users.length === 0 ? (
            <div className="text-sm text-txt-gray">No users to show yet.</div>
          ) : (
            users.map((u) => (
              <Link
                key={u._id || u.username}
                to={u._id ? `/profile/${u._id}` : "/explore"}
                className="txt-card p-4 flex items-center gap-3 hover:bg-txt-light transition"
              >
                {u.avatar ? (
                  <img
                    src={u.avatar}
                    alt={u.username}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="txt-avatar txt-avatar-sm">
                    {(u.displayName || u.username || "?").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-medium text-txt-black truncate">{u.displayName || u.username}</div>
                  <div className="text-xs text-txt-gray truncate">@{u.username}</div>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Recommended posts from explore */}
      {posts.length > 0 && (
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Recommended for You</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {posts.map((post) => (
              <Link
                key={post._id}
                to={`/post/${post._id}`}
                className="txt-card p-4 flex flex-col h-min transition hover:bg-txt-light"
              >
                <div className="text-txt-dark text-sm mb-2 whitespace-pre-wrap break-words">
                  {post.content}
                </div>
                <div className="flex justify-between text-xs text-txt-gray mt-2">
                  <span>
                    @{post.user?.username || "user"} · {post.likesCount || 0} likes · {post.commentsCount || 0} comments
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExplorePage;
