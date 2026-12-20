import { useState } from "react";
import api from "../services/api";

const PostCard = ({ post }) => {
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(post.likesCount || 0);

  const toggleLike = async () => {
    try {
      const res = await api.post("/likes", { postId: post._id });
      if (res.data.success) {
        setLiked(res.data.liked);
        setLikes(res.data.liked ? likes + 1 : Math.max(0, likes - 1));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const user = post.user || {};
  const time = post.createdAt ? new Date(post.createdAt).toLocaleDateString() : "";

  return (
    <article className="card p-4">
      <header className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-full bg-txt-gray flex items-center justify-center text-txt-black font-bold text-xs">
          {user.displayName?.charAt(0) || user.username?.charAt(0) || "?"}
        </div>
        <div>
          <div className="text-sm font-medium text-txt-black">{user.displayName || user.username || "User"}</div>
          <div className="text-xs text-txt-gray">@{user.username || "user"} · {time}</div>
        </div>
      </header>
      <div className="text-txt-dark text-sm mb-3 whitespace-pre-wrap break-words">{post.content}</div>
      <div className="flex gap-4 text-xs text-txt-gray">
        <button onClick={toggleLike} className={`flex items-center gap-1.5 transition ${liked ? "text-brand-accent" : ""}`}>
          <span>♡</span> <span>{likes}</span>
        </button>
        <button className="flex items-center gap-1.5">💬 {post.commentsCount || 0}</button>
        <button className="flex items-center gap-1.5">🔄 {post.repostsCount || 0}</button>
        <button className="flex items-center gap-1.5">🔖 {post.bookmarksCount || 0}</button>
      </div>
      {post.isBoosted && (
        <div className="mt-3 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs border border-blue-100">
          Boosted post
        </div>
      )}
    </article>
  );
};

export default PostCard;
