import { useState, useEffect } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import PostForm from "../components/PostForm";
import PostCard from "../components/PostCard";

const Home = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [costInfo, setCostInfo] = useState(null);

  const fetchPosts = async () => {
    try {
      const res = await api.get("/posts");
      setPosts(res.data.posts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCostInfo = async () => {
    try {
      const res = await api.get("/posts/cost-info");
      setCostInfo(res.data);
    } catch (err) {
      setCostInfo({ freePostsPerWindow: 5, postsUsedInWindow: 0, freeRemaining: 5, nextPostCost: 0 });
    }
  };

  useEffect(() => {
    fetchPosts();
    fetchCostInfo();
  }, []);

  const handlePostCreated = (newPost) => {
    setPosts([newPost, ...posts]);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex justify-between items-end mb-6">
        <h1 className="text-2xl font-bold text-txt-black">TxtEarn</h1>
        <p className="text-sm text-txt-gray">Share. Connect. Earn.</p>
      </div>

      {costInfo && (
        <div className="mb-6 p-4 rounded-lg border border-txt-light bg-white text-sm">
          <div className="flex justify-between mb-2">
            <span className="text-txt-dark">Posts this window</span>
            <span className="font-medium">{costInfo.postsUsedInWindow} / {costInfo.freePostsPerWindow}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-txt-dark">Next post cost</span>
            <span className={`font-medium ${costInfo.nextPostCost > 0 ? "text-red-600" : "text-green-600"}`}>
              {costInfo.nextPostCost > 0 ? `₱${costInfo.nextPostCost}` : "Free"}
            </span>
          </div>
        </div>
      )}

      <PostForm onPostCreated={handlePostCreated} costInfo={costInfo} />

      <div className="mt-8 space-y-4">
        {loading ? (
          <div className="text-center text-txt-gray py-8">Loading posts...</div>
        ) : posts.length === 0 ? (
          <div className="text-center text-txt-gray py-8">No posts yet. Be the first to share!</div>
        ) : (
          posts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))
        )}
      </div>
    </div>
  );
};

export default Home;
