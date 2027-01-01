import { useEffect, useState } from "react";
import api from "../services/api";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import PostCard from "../components/PostCard";
import EarningsPage from "./Earnings";
import RewardsPage from "./Rewards";

const Profile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const socket = useSocket();
  const [user, setUser] = useState(null);
  const [isProfileOnline, setIsProfileOnline] = useState(false);
  const [posts, setPosts] = useState([]);
  const [reposts, setReposts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [activeTab, setActiveTab] = useState("posts");
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileView, setProfileView] = useState("content"); // content | monetization | connections
  const [monetizationTab, setMonetizationTab] = useState("earnings");
  const [connectionsView, setConnectionsView] = useState(null); // "followers" | "following" | null
  const [connectionsList, setConnectionsList] = useState([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [myFollowingSet, setMyFollowingSet] = useState(new Set());
  const [followBusyById, setFollowBusyById] = useState({});

  useEffect(() => {
    // /profile (own profile) requires login; /profile/:id is public
    if (!id && !authUser) {
      navigate("/login", { replace: true });
      return;
    }
    const load = async () => {
      setLoading(true);
      try {
        const targetId = id || "me";
        const uRes = await api.get(`/users/${targetId}`);
        const profileUser = uRes.data.user;
        setUser(profileUser);
        try {
          const pRes = await api.get(`/users/${targetId}/posts`);
          setPosts(pRes.data.posts || []);
        } catch {
          setPosts([]);
        }
        // reposts (public)
        try {
          const uid = profileUser?._id || targetId;
          const rRes = await api.get(`/reposts/user/${uid}`);
          setReposts(rRes.data.reposts || []);
        } catch {
          setReposts([]);
        }
        // saved posts (own profile only)
        const own = (!id && !!authUser) || (id === "me" && !!authUser) || (authUser && profileUser && String(authUser._id) === String(profileUser._id));
        if (own) {
          try {
            const bRes = await api.get("/bookmarks/me");
            setSavedPosts(bRes.data.bookmarks || []);
          } catch {
            setSavedPosts([]);
          }
        } else {
          setSavedPosts([]);
        }
      } catch (err) {
        console.error(err);
        setUser(null);
        setPosts([]);
        setReposts([]);
        setSavedPosts([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, authUser?._id, navigate]);

  const isOwnProfile = !id || id === "me" || (authUser && user && String(authUser._id) === String(user._id));

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e) => {
      if (!e.target.closest("[data-profile-account-menu]")) setAccountMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setAccountMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    const loadFollow = async () => {
      if (!user?._id || !authUser?._id || isOwnProfile) return;
      try {
        const res = await api.get(`/follows/${user._id}/status`);
        setFollowing(!!res.data?.following);
      } catch {
        // ignore
      }
    };
    loadFollow();
  }, [user?._id, authUser?._id, isOwnProfile]);

  useEffect(() => {
    const profileId = user?._id ? String(user._id) : null;
    if (!profileId) return;
    setIsProfileOnline(false);
    if (!socket) return;
    const onState = ({ onlineUserIds } = {}) => {
      const ids = Array.isArray(onlineUserIds) ? onlineUserIds.map(String) : [];
      if (ids.includes(profileId)) setIsProfileOnline(true);
    };
    const onUpdate = ({ userId, isOnline } = {}) => {
      if (String(userId) === profileId) setIsProfileOnline(!!isOnline);
    };
    socket.on("presence:state", onState);
    socket.on("presence:update", onUpdate);
    socket.emit("presence:query", [profileId]);
    const t = setTimeout(() => socket.emit("presence:query", [profileId]), 1000);
    return () => {
      clearTimeout(t);
      socket.off("presence:state", onState);
      socket.off("presence:update", onUpdate);
    };
  }, [socket, user?._id]);

  useEffect(() => {
    setConnectionsView(null);
    setConnectionsList([]);
    setProfileView("content");
  }, [id]);

  const toggleFollow = async () => {
    if (!user?._id || followBusy) return;
    setFollowBusy(true);
    try {
      if (following) {
        const res = await api.post(`/follows/${user._id}/unfollow`);
        if (res.data?.success) {
          setFollowing(false);
          setUser((prev) => prev ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 0) - 1) } : prev);
          setMyFollowingSet((prev) => { const n = new Set(prev); n.delete(String(user._id)); return n; });
        }
      } else {
        const res = await api.post(`/follows/${user._id}/follow`);
        if (res.data?.success) {
          setFollowing(true);
          setUser((prev) => prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : prev);
          setMyFollowingSet((prev) => new Set(prev).add(String(user._id)));
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || "";
      if (msg.toLowerCase().includes("already following")) setFollowing(true);
    } finally {
      setFollowBusy(false);
    }
  };

  const openConnections = async (type) => {
    const uid = user?._id;
    if (!uid) return;
    setConnectionsView(type);
    setProfileView("connections");
    setConnectionsLoading(true);
    try {
      const [listRes, myFollowingRes] = await Promise.all([
        api.get(`/follows/${uid}/${type}`),
        authUser?._id ? api.get(`/follows/${authUser._id}/following`) : Promise.resolve(null),
      ]);
      const list = type === "followers" ? (listRes.data.followers || []) : (listRes.data.following || []);
      setConnectionsList(list.filter(Boolean));
      if (myFollowingRes?.data?.following) {
        setMyFollowingSet(new Set((myFollowingRes.data.following || []).filter(Boolean).map((u) => String(u._id || u))));
      } else {
        setMyFollowingSet(new Set());
      }
    } catch (err) {
      console.error(err);
      setConnectionsList([]);
    } finally {
      setConnectionsLoading(false);
    }
  };

  const toggleFollowUser = async (targetId) => {
    if (!authUser?._id || !targetId) return;
    const key = String(targetId);
    if (key === String(authUser._id) || followBusyById[key]) return;
    const isFollowingTarget = myFollowingSet.has(key);
    setFollowBusyById((p) => ({ ...p, [key]: true }));
    try {
      if (isFollowingTarget) {
        await api.post(`/follows/${targetId}/unfollow`);
        setMyFollowingSet((prev) => { const n = new Set(prev); n.delete(key); return n; });
        if (String(user?._id) === key) {
          setFollowing(false);
          setUser((prev) => prev ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 0) - 1) } : prev);
        }
        if (isOwnProfile && connectionsView === "following") {
          setUser((prev) => prev ? { ...prev, followingCount: Math.max(0, (prev.followingCount || 0) - 1) } : prev);
          setConnectionsList((prev) => prev.filter((u) => String(u._id) !== key));
        }
      } else {
        await api.post(`/follows/${targetId}/follow`);
        setMyFollowingSet((prev) => new Set(prev).add(key));
        if (String(user?._id) === key) {
          setFollowing(true);
          setUser((prev) => prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : prev);
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || "";
      if (msg.toLowerCase().includes("already following")) {
        setMyFollowingSet((prev) => new Set(prev).add(key));
      }
    } finally {
      setFollowBusyById((p) => ({ ...p, [key]: false }));
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading profile...</div>;
  if (!user) return <div className="text-center py-20 text-txt-gray">Profile not found.</div>;

  const accountMenuItems = [
    { label: "Settings", path: "/settings", icon: "⚙️" },
    ...(authUser?.role === "admin" ? [{ label: "Admin", path: "/admin", icon: "🛡️" }] : []),
  ];

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="card p-0 mb-8 relative border-txt-border">
        {/* Cover */}
        <div className="h-28 sm:h-36 bg-gradient-to-r from-gray-200 to-gray-100 dark:from-[#16181C] dark:to-[#1D1F23] overflow-hidden rounded-t-xl">
          {user.coverPhoto ? (
            <img
              src={user.coverPhoto}
              alt={`${user.displayName || user.username} cover`}
              className="w-full h-full object-cover"
            />
          ) : null}
        </div>

        {isOwnProfile && (
          <div className="absolute top-3 right-3 lg:hidden z-20" data-profile-account-menu>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-txt-border bg-white/95 text-txt-black hover:bg-white transition shadow-sm"
              aria-label={accountMenuOpen ? "Close account menu" : "Open account menu"}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            {accountMenuOpen && (
              <div
                className="absolute right-0 top-12 w-56 bg-white border border-txt-border rounded-xl shadow-txt-lg z-30 py-2"
                role="menu"
                aria-label="Account menu"
              >
                <div className="px-4 py-2 text-xs font-semibold text-txt-gray uppercase tracking-wider">
                  Account menu
                </div>
                {accountMenuItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-txt-dark hover:bg-txt-light transition-colors"
                  >
                    <span className="w-5 text-center" aria-hidden="true">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                ))}
                <div className="my-1 border-t border-txt-border" />
                <div className="px-4 py-2 text-xs font-semibold text-txt-gray uppercase tracking-wider">
                  Info
                </div>
                {[
                  { label: "About", path: "/about" },
                  { label: "Privacy Policy", path: "/privacy-policy" },
                  { label: "Terms", path: "/terms" },
                  { label: "Guidelines", path: "/community-guidelines" },
                  { label: "Contact", path: "/contact" },
                  { label: "Cookie Policy", path: "/cookie-policy" },
                ].map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm text-txt-dark hover:bg-txt-light transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="my-1 border-t border-txt-border" />
                {authUser ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-txt-dark hover:bg-txt-light transition-colors text-left"
                  >
                    <span className="w-5 text-center flex justify-center" aria-hidden="true">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                      </svg>
                    </span>
                    <span>Log out</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-txt-dark hover:bg-txt-light transition-colors"
                  >
                    <span className="w-5 text-center flex justify-center" aria-hidden="true">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                        <polyline points="10 17 15 12 10 7" />
                        <line x1="15" y1="12" x2="3" y2="12" />
                      </svg>
                    </span>
                    <span>Log in</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        <div className="px-6 pb-6">
          <div className="flex items-end justify-between gap-4 -mt-10 mb-4">
            <div className="relative">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.displayName || user.username}
                  className="w-20 h-20 rounded-full object-cover border-4 border-white bg-white shadow-sm"
                />
              ) : (
                <div className="w-20 h-20 rounded-full border-4 border-white bg-gray-200 flex items-center justify-center text-xl font-bold text-txt-dark shadow-sm">
                  {(user.displayName || user.username || "U").charAt(0).toUpperCase()}
                </div>
              )}
              {isProfileOnline && (
                <span
                  className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-white"
                  title="Online"
                  aria-label="Online"
                ></span>
              )}
            </div>

            {isOwnProfile && (
              <button
                onClick={() => navigate("/edit-profile")}
                className="mb-2 rounded-full px-4 py-1.5 text-sm font-medium border border-txt-gray text-txt-dark hover:bg-txt-light transition"
              >
                Edit profile
              </button>
            )}
          </div>

          <div className="min-w-0 mb-5">
            <h2 className="text-2xl font-bold text-txt-black leading-tight">{user.displayName || user.username}</h2>
            <p className="text-sm text-txt-gray mt-1">@{user.username}</p>
            {user.bio && <p className="mt-3 text-sm text-txt-dark leading-relaxed whitespace-pre-wrap">{user.bio}</p>}
          </div>

          {/* Stats row */}
          <div className="flex items-center gap-6 flex-wrap">
            <div>
              <p className="text-2xl font-bold text-txt-black">{user.postsCount || 0}</p>
              <p className="text-xs text-txt-gray">Posts</p>
            </div>
            <button type="button" onClick={() => openConnections("followers")} className="text-left hover:opacity-80 transition">
              <p className="text-2xl font-bold text-txt-black">{user.followersCount || 0}</p>
              <p className="text-xs text-txt-gray">Followers</p>
            </button>
            <button type="button" onClick={() => openConnections("following")} className="text-left hover:opacity-80 transition">
              <p className="text-2xl font-bold text-txt-black">{user.followingCount || 0}</p>
              <p className="text-xs text-txt-gray">Following</p>
            </button>
            {isOwnProfile && (
              <div className="ml-auto">
                <button
                  type="button"
                  onClick={() => setProfileView((v) => (v === "monetization" ? "content" : "monetization"))}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium border transition ${
                    profileView === "monetization"
                      ? "bg-txt-black text-txt-white border-txt-black"
                      : "border-txt-gray text-txt-dark hover:bg-txt-light"
                  }`}
                >
                  Monetization
                </button>
              </div>
            )}
            {!isOwnProfile && authUser && (
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleFollow}
                  disabled={followBusy}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium border transition disabled:opacity-60 ${
                    following
                      ? "border-txt-gray text-txt-dark hover:bg-txt-light"
                      : "bg-txt-black text-txt-white border-txt-black hover:opacity-90"
                  }`}
                >
                  {followBusy ? "..." : following ? "Following" : "Follow"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/messages?user=${user._id}`)}
                  className="rounded-full px-4 py-1.5 text-sm font-medium border border-txt-gray text-txt-dark hover:bg-txt-light transition"
                >
                  Message
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {profileView === "connections" ? (
        <div>
          <div className="mb-4 border-b border-txt-border pb-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => { setProfileView("content"); setConnectionsView(null); }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-txt-light text-txt-black"
                aria-label="Back"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <h3 className="text-base font-semibold text-txt-black">
                {connectionsView === "followers" ? "Followers" : "Following"}
              </h3>
            </div>
          </div>

          {connectionsLoading ? (
            <div className="text-center text-txt-gray py-8 text-sm">Loading...</div>
          ) : connectionsList.length === 0 ? (
            <div className="text-center text-txt-gray py-8 text-sm">
              {connectionsView === "followers" ? "No followers yet." : "Not following anyone yet."}
            </div>
          ) : (
            <div>
              {connectionsList.map((u) => {
                const uid = String(u._id);
                const isMe = authUser?._id && uid === String(authUser._id);
                const isFollowingUser = myFollowingSet.has(uid);
                const busy = !!followBusyById[uid];
                const name = u.displayName || u.username || "User";
                return (
                  <div key={uid} className="flex items-center gap-3 py-3 border-b border-txt-border">
                    <button
                      type="button"
                      onClick={() => navigate(`/profile/${uid}`)}
                      className="shrink-0"
                      aria-label={`Open ${name} profile`}
                    >
                      {u.avatar ? (
                        <img src={u.avatar} alt={name} className="w-10 h-10 rounded-full object-cover border border-txt-border bg-white" />
                      ) : (
                        <div className="w-10 h-10 rounded-full border border-txt-border bg-gray-200 flex items-center justify-center text-sm font-semibold text-txt-dark">
                          {name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/profile/${uid}`)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-sm font-medium text-txt-black truncate">{name}</div>
                      <div className="text-xs text-txt-gray truncate">@{u.username || "user"}</div>
                    </button>
                    {!isMe && authUser && (
                      <button
                        type="button"
                        onClick={() => toggleFollowUser(uid)}
                        disabled={busy}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium border transition disabled:opacity-60 shrink-0 ${
                          isFollowingUser
                            ? "border-txt-gray text-txt-dark hover:bg-txt-light"
                            : "bg-txt-black text-txt-white border-txt-black hover:opacity-90"
                        }`}
                      >
                        {busy ? "..." : isFollowingUser ? "Following" : "Follow"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : profileView === "content" ? (
        <>
          <div className="mb-4 border-b border-txt-border">
            <div className="flex items-center gap-5">
              {[
                { key: "posts", label: "Posts" },
                { key: "reposts", label: "Reposts" },
                ...(isOwnProfile ? [{ key: "saves", label: "Saved" }] : []),
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab.key ? "border-txt-black text-txt-black" : "border-transparent text-txt-gray hover:text-txt-dark"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            {activeTab === "posts" && (
              posts.length === 0 ? (
                <div className="text-center text-txt-gray py-8">No posts yet.</div>
              ) : (
                posts.map((post) => (
                  <PostCard key={post._id} post={{ ...post, user: post.user || user }} showBoostAction={isOwnProfile} showShareAction={true} />
                ))
              )
            )}

            {activeTab === "reposts" && (
              reposts.length === 0 ? (
                <div className="text-center text-txt-gray py-8">No reposts yet.</div>
              ) : (
                reposts.map((post) => (
                  <div key={post.repostId || post._id} className="space-y-2">
                    <div className="px-1 text-xs font-medium text-txt-gray flex items-center gap-1.5">
                      <span aria-hidden="true">↻</span>
                      <span>Reposted</span>
                    </div>
                    <PostCard post={post} showBoostAction={isOwnProfile} showShareAction={true} />
                  </div>
                ))
              )
            )}

            {activeTab === "saves" && isOwnProfile && (
              savedPosts.length === 0 ? (
                <div className="text-center text-txt-gray py-8">No saved posts yet.</div>
              ) : (
                savedPosts.map((post) => (
                  <PostCard key={post._id} post={{ ...post, userBookmarked: true }} showBoostAction={isOwnProfile} showShareAction={true} />
                ))
              )
            )}
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 border-b border-txt-border">
            <div className="flex items-center gap-5">
              {[
                { key: "earnings", label: "Earnings" },
                { key: "rewards", label: "Rewards" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setMonetizationTab(tab.key)}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                    monetizationTab === tab.key ? "border-txt-black text-txt-black" : "border-transparent text-txt-gray hover:text-txt-dark"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="[&>div]:!max-w-none [&>div]:!mx-0 [&>div]:!px-0 [&>div]:!py-0">
            {monetizationTab === "earnings" ? <EarningsPage /> : <RewardsPage />}
          </div>
        </>
      )}
    </div>
  );
};

export default Profile;
