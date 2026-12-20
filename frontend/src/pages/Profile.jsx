import { useEffect, useState } from "react";
import api from "../services/api";
import { useParams } from "react-router-dom";

const Profile = () => {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const targetId = id || "me";
        const uRes = await api.get(`/users/${targetId}`);
        const pRes = await api.get(`/users/${targetId}/posts`);
        setUser(uRes.data.user);
        setPosts(pRes.data.posts || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading profile...</div>;
  if (!user) return <div className="text-center py-20 text-txt-gray">Profile not found.</div>;

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="card p-6 text-center mb-8">
        <div className="w-20 h-20 rounded-full bg-txt-gray mx-auto mb-4 flex items-center justify-center text-txt-black font-bold text-2xl">
          {user.displayName?.charAt(0) || user.username?.charAt(0) || "?"}
        </div>
        <h2 className="text-xl font-bold text-txt-black">{user.displayName || user.username}</h2>
        <p className="text-sm text-txt-gray">@{user.username}</p>
        {user.bio && <p className="mt-2 text-sm text-txt-dark">{user.bio}</p>}
      </div>

      <div className="space-y-4">
        {posts.length === 0 ? (
          <div className="text-center text-txt-gray py-8">No posts yet.</div>
        ) : (
          posts.map((post) => (
            <div key={post._id} className="card p-4">
              <div className="text-txt-dark text-sm mb-2 whitespace-pre-wrap break-words">{post.content}</div>
              <div className="text-xs text-txt-gray">{post.likesCount || 0} likes · {post.commentsCount || 0} comments</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Profile;
