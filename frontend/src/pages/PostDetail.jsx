import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../services/api";
import PostCard from "../components/PostCard";

const PostDetail = () => {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/posts/${id}`);
        setPost(res.data.post || null);
      } catch (err) {
        setError(err.response?.data?.message || "Post not found.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading post...</div>;
  if (error || !post) return <div className="text-center py-20 text-txt-gray">{error || "Post not found."}</div>;

  return (
    <div className="max-w-2xl mx-auto p-4">
      <PostCard post={post} />
    </div>
  );
};

export default PostDetail;
