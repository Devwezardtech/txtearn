import { useState, useEffect, Fragment, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import PostForm from "../components/PostForm";
import PostCard from "../components/PostCard";
import FeedAdCard from "../components/FeedAdCard";

const SEARCH_HISTORY_KEY = "txtearn_search_history";

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [costInfo, setCostInfo] = useState(null);
  const [feedType, setFeedType] = useState("home"); // home, following, latest, trending, recommended
  const [showComposer, setShowComposer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchHistory, setSearchHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || "[]"); } catch { return []; }
  });
  const searchInputRef = useRef(null);
  const searchTimerRef = useRef(null);
  const [showFeedTabs, setShowFeedTabs] = useState(true);

  useEffect(() => {
    const getScrollTop = () => {
      const main = document.querySelector("main");
      if (main && main.scrollHeight > main.clientHeight + 10) return main.scrollTop;
      return window.scrollY || document.documentElement.scrollTop || 0;
    };
    let last = getScrollTop();
    const onScroll = () => {
      const y = getScrollTop();
      const delta = y - last;
      if (Math.abs(delta) < 4) return;
      if (delta > 0 && y > 60) setShowFeedTabs(false);
      else if (delta < 0) setShowFeedTabs(true);
      last = y;
    };
    const main = document.querySelector("main");
    if (main) main.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (main) main.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await api.get(`/feed/${feedType}`);
      setPosts(res.data.posts || []);
      // Update cost info from home feed response if available
      if (res.data.type === "home" && res.data.costInfo) {
        setCostInfo(res.data.costInfo);
      }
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
  }, [feedType]);

  // Open/close composer from mobile/tablet bottom "Create" button (?create=1)
  useEffect(() => {
    const wantsCreate = searchParams.get("create") === "1";
    if (!wantsCreate) {
      setShowComposer(false);
      return;
    }
    if (!user) {
      const next = new URLSearchParams(searchParams);
      next.delete("create");
      setSearchParams(next, { replace: true });
      navigate("/login", { replace: true });
      return;
    }
    setShowComposer(true);
  }, [searchParams, setSearchParams, user, navigate]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!q) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    searchTimerRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/users/search?q=${encodeURIComponent(q)}`);
        setSearchResults((res.data.users || []).slice(0, 8));
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 250);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [searchQuery, searchOpen]);

  const saveSearchHistory = (entry) => {
    const prev = (() => { try { return JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || "[]"); } catch { return []; } })();
    const next = [entry, ...prev.filter((x) => String(x._id || x.username) !== String(entry._id || entry.username))].slice(0, 8);
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
    setSearchHistory(next);
  };

  const openSearch = () => { setSearchOpen(true); setSearchQuery(""); setSearchResults([]); };
  const closeSearch = () => { setSearchOpen(false); setSearchQuery(""); setSearchResults([]); };

  const goToUser = (u) => {
    if (!u?._id) return;
    saveSearchHistory({ _id: u._id, username: u.username, displayName: u.displayName, avatar: u.avatar });
    closeSearch();
    navigate(`/profile/${u._id}`);
  };

  const removeHistoryItem = (id) => {
    const prev = (() => { try { return JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || "[]"); } catch { return []; } })();
    const next = prev.filter((x) => String(x._id) !== String(id));
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
    setSearchHistory(next);
  };

  const handlePostCreated = (newPost) => {
    setPosts([newPost, ...posts]);
  };

  // Toggle between feed types
  const toggleFeedType = (type) => {
    setFeedType(type);
  };

  const feedTabs = [
    { key: "home", label: "Feed" },
    { key: "following", label: "Following" },
    { key: "latest", label: "Latest" },
    { key: "trending", label: "Trending" },
    { key: "recommended", label: "Recommended" },
  ];

  return (
    <div className="max-w-2xl mx-auto px-0 pt-[46px] pb-6">
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center px-4 pt-16 sm:pt-24" onMouseDown={(e) => { if (e.target === e.currentTarget) closeSearch(); }}>
          <div className="w-full max-w-xl bg-white rounded-xl border border-txt-border shadow-txt-lg overflow-hidden" role="dialog" aria-modal="true" aria-label="Search">
            <div className="p-3 border-b border-txt-light flex items-center gap-2">
              <svg className="w-4 h-4 text-txt-gray shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") closeSearch(); }}
                placeholder="Search users..."
                className="flex-1 min-w-0 bg-transparent text-sm text-txt-black placeholder:text-txt-gray outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery("")} className="text-txt-gray hover:text-txt-black text-sm px-1" aria-label="Clear search">×</button>
              )}
              <button type="button" onClick={closeSearch} className="text-sm text-txt-gray hover:text-txt-black px-2">Cancel</button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {!searchQuery.trim() ? (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-txt-gray uppercase tracking-wider">Recent searches</div>
                  {searchHistory.length === 0 ? (
                    <div className="px-4 py-6 text-sm text-txt-gray text-center">No recent searches.</div>
                  ) : (
                    searchHistory.map((h) => {
                      const name = h.displayName || h.username || "User";
                      return (
                        <div key={String(h._id || h.username)} className="flex items-center gap-3 px-4 py-3 hover:bg-txt-light border-b border-txt-light last:border-b-0">
                          <button type="button" onClick={() => goToUser(h)} className="shrink-0">
                            {h.avatar ? (
                              <img src={h.avatar} alt={name} className="w-9 h-9 rounded-full object-cover border border-txt-light bg-white" />
                            ) : (
                              <div className="w-9 h-9 rounded-full border border-txt-light bg-gray-200 flex items-center justify-center text-xs font-semibold text-txt-dark">
                                {name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </button>
                          <button type="button" onClick={() => goToUser(h)} className="min-w-0 flex-1 text-left">
                            <div className="text-sm font-medium text-txt-black truncate">{name}</div>
                            <div className="text-xs text-txt-gray truncate">@{h.username || "user"}</div>
                          </button>
                          <button type="button" onClick={() => removeHistoryItem(h._id)} className="text-txt-gray hover:text-txt-black px-2" aria-label="Remove">×</button>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-txt-gray uppercase tracking-wider">People</div>
                  {searchLoading ? (
                    <div className="px-4 py-6 text-sm text-txt-gray text-center">Searching...</div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-4 py-6 text-sm text-txt-gray text-center">No matching users found.</div>
                  ) : (
                    searchResults.map((u) => {
                      const name = u.displayName || u.username || "User";
                      return (
                        <button
                          key={String(u._id)}
                          type="button"
                          onClick={() => goToUser(u)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-txt-light border-b border-txt-light last:border-b-0 text-left"
                        >
                          {u.avatar ? (
                            <img src={u.avatar} alt={name} className="w-9 h-9 rounded-full object-cover border border-txt-light bg-white shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full border border-txt-light bg-gray-200 flex items-center justify-center text-xs font-semibold text-txt-dark shrink-0">
                              {name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-txt-black truncate">{name}</div>
                            <div className="text-xs text-txt-gray truncate">@{u.username || "user"}</div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      <div className={`fixed top-0 lg:top-16 left-0 right-0 z-40 bg-txt-white/95 backdrop-blur border-b border-txt-border ${showFeedTabs ? "translate-y-0" : "-translate-y-full"}`}>
        <div className="max-w-2xl mx-auto px-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap min-w-0">
              {feedTabs.map((tab) => {
                const active = feedType === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => toggleFeedType(tab.key)}
                    className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                      active
                        ? "border-txt-black text-txt-black"
                        : "border-transparent text-txt-gray hover:text-txt-dark"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={openSearch}
              className="py-3 shrink-0 text-txt-gray hover:text-txt-black transition"
              aria-label="Search TxtEarn"
              title="Search TxtEarn"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      {showComposer && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onMouseDown={(e) => { if (e.target === e.currentTarget) navigate("/", { replace: true }); }}
        >
          <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-xl shadow-txt-lg max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-4 py-3 flex items-center justify-between z-10 rounded-t-2xl sm:rounded-t-xl">
              <h3 className="text-base font-semibold text-txt-black">Create post</h3>
              <button
                type="button"
                onClick={() => navigate("/", { replace: true })}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-txt-light text-txt-gray"
                aria-label="Close create post"
              >
                ×
              </button>
            </div>
            <div className="p-4 pb-24 sm:pb-4">
              <PostForm onPostCreated={(newPost) => { handlePostCreated(newPost); navigate("/", { replace: true }); }} costInfo={costInfo} />
            </div>
          </div>
        </div>
      )}

      <div>
        {loading ? (
          <div className="text-center text-txt-gray py-8">Loading posts...</div>
        ) : posts.length === 0 ? (
          <div className="text-center text-txt-gray py-8">No posts yet. Be the first to share!</div>
        ) : (
          posts.map((post, index) => (
            <Fragment key={post._id}>
              <PostCard post={post} />
              {(index + 1) % 5 === 0 && <FeedAdCard slotKey={`feed-${feedType}-${index}`} />}
            </Fragment>
          ))
        )}
      </div>
    </div>
  );
};

export default Home;