import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const AdminDashboard = () => {
  const { user } = useAuth();
  const role = user?.role;
  const [stats, setStats] = useState({});
  const [logs, setLogs] = useState([]);
  const [section, setSection] = useState("dashboard"); // dashboard, users, posts, ads, creators, rewards, boost, finance, config
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (role !== "admin") {
      setLoading(false);
      return;
    }
    fetchData();
  }, [user, role]);

  const [adsRange, setAdsRange] = useState("7d");

  const fetchData = async (range = adsRange) => {
    try {
      const statsRes = await api.get(`/admin/stats?range=${encodeURIComponent(range)}`);
      setStats(statsRes.data.stats || {});
      const logsRes = await api.get("/admin/logs");
      setLogs(logsRes.data.logs || []);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch admin data:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (section !== "dashboard" || role !== "admin") return;
    fetchData(adsRange);
    const t = setInterval(() => fetchData(adsRange), 10000);
    return () => clearInterval(t);
  }, [section, role, adsRange]);

  // Section state for users, posts
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [usersTotal, setUsersTotal] = useState(0);

  const [postsPage, setPostsPage] = useState(1);
  const [postsSearch, setPostsSearch] = useState("");
  const [posts, setPosts] = useState([]);
  const [postsTotal, setPostsTotal] = useState(0);

  const [adConfig, setAdConfig] = useState({
    freePostsPerWindow: 5,
    postCharacterLimit: 50,
    creatorRevenuePercent: 60,
    platformRevenuePercent: 40,
    readerRewardPoolPercent: 10,
    minimumWithdrawalAmount: 1.0,
    maxBoostedPostsPerDay: 5,
    boostStartingDailyBudget: 0.29,
    missionTargetMin: 10,
    missionTargetMax: 100,
  });
  const [adFormErrors, setAdFormErrors] = useState({});

  const [adsEarningsConfig, setAdsEarningsConfig] = useState({ adPayPer100kViewsUsd: 1, creatorSharePercent: 60, platformSharePercent: 40 });
  const [adsPreviewEnabled, setAdsPreviewEnabled] = useState(false);
  const [adsConfigMsg, setAdsConfigMsg] = useState("");
  useEffect(() => {
    if (section === "ads") {
      api.get("/admin/config").then((res) => {
        const cfg = res.data?.config || {};
        setAdsEarningsConfig({
          adPayPer100kViewsUsd: cfg.adPayPer100kViewsUsd ?? 1,
          creatorSharePercent: cfg.creatorSharePercent ?? 60,
          platformSharePercent: cfg.platformSharePercent ?? 40,
        });
        const preview = !!cfg.adsPreviewEnabled;
        setAdsPreviewEnabled(preview);
        localStorage.setItem("adsPreviewEnabled", preview ? "true" : "false");
        setAdConfig((prev) => ({ ...prev, ...cfg }));
      }).catch(() => {});
    }
  }, [section]);

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [actionStatus, setActionStatus] = useState(null);

  const fetchUsers = async () => {
    try {
      const res = await api.get(`/admin/users?search=${encodeURIComponent(usersSearch)}&page=${usersPage}&limit=20`);
      setUsers(res.data.users || []);
      setUsersTotal(res.data.total || 0);
    } catch (err) {
      console.error("Failed to fetch users", err);
    }
  };

  const fetchPosts = async () => {
    try {
      const res = await api.get(`/admin/posts?search=${encodeURIComponent(postsSearch)}&page=${postsPage}&limit=20`);
      setPosts(res.data.posts || []);
      setPostsTotal(res.data.total || 0);
    } catch (err) {
      console.error("Failed to fetch posts", err);
    }
  };

  useEffect(() => { if (section === "users" && role === "admin") fetchUsers(); }, [section, usersPage]);
  useEffect(() => { if (section === "posts" && role === "admin") fetchPosts(); }, [section, postsPage]);

  const [creators, setCreators] = useState([]);
  const fetchCreators = async () => {
    try {
      const res = await api.get("/admin/creators/earnings");
      setCreators(res.data.earnings || []);
    } catch (err) {
      console.error("Failed to fetch creators", err);
    }
  };
  useEffect(() => { if (section === "creators" && role === "admin") fetchCreators(); }, [section, role]);

  if (role !== "admin") {
    return (
      <div className="text-center py-20 text-txt-gray">
        <h2>Access Denied</h2>
        <p>Admin privileges required.</p>
      </div>
    );
  }

  // --- Dashboard ---
  const renderDashboard = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Admin Dashboard</h2>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-5 sm:mb-8">
        {[
          { label: "Total Users", value: stats.totalUsers ?? 0 },
          { label: "Active Users", value: stats.activeUsers ?? 0 },
          { label: "Total Posts", value: stats.totalPosts ?? 0 },
          { label: "Total Views", value: stats.totalViews ?? 0 },
          { label: "Qualified Views", value: stats.qualifiedViews ?? 0 },
          { label: "Ad Revenue", value: `$${stats.totalAdRevenue ?? 0}` },
          { label: "Creator Liabilities", value: `$${stats.creatorLiabilities ?? 0}` },
          { label: "Reader Reward Pool", value: `$${stats.readerRewardPool ?? 0}` },
          { label: "Boost Revenue", value: `$${stats.boostRevenue ?? 0}` },
          { label: "Platform Revenue", value: `$${stats.platformRevenue ?? 0}` },
          { label: "Pending Withdrawals", value: stats.pendingWithdrawals ?? 0 },
          { label: "Pending Amount", value: `$${stats.pendingWithdrawalAmount ?? 0}` },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-txt-light p-3 sm:p-4 rounded-lg">
            <div className="text-2xl sm:text-3xl font-semibold text-txt-black">{item.value}</div>
            <div className="text-[11px] sm:text-xs text-txt-gray uppercase tracking-wider leading-tight mt-1">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Platform Feed Ads Monitor (after-5-posts platform ads) */}
      <div className="txt-card p-6 mt-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider">Platform Feed Ads Monitor</h3>
              <span className="text-[10px] px-2 py-0.5 rounded border border-txt-light text-txt-gray font-medium">
                {stats.platformAdsPreviewMode ? "PREVIEW MODE" : "REAL ADS MODE"}
              </span>
            </div>
            <p className="text-xs text-txt-gray mt-1">
              {stats.platformAdsPreviewMode
                ? "Realtime real counts from users/visitors seeing the temporary preview ads (preview ON)."
                : "Realtime real counts from actual platform ads shown after every 5 posts (preview OFF)."}
            </p>
          </div>
          <div className="sm:text-right shrink-0">
            <div className="text-2xl sm:text-3xl font-semibold text-txt-black">{stats.platformAdViewsTotal ?? 0}</div>
            <div className="text-xs text-txt-gray uppercase tracking-wider">Total Ad Views</div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
            <div className="text-xs font-medium text-txt-gray">
              {adsRange === "today" ? "Today" : adsRange === "month" ? "This month" : adsRange === "year" ? "This year" : "Last 7 days"}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {[
                { key: "today", label: "Today" },
                { key: "7d", label: "Last 7 days" },
                { key: "month", label: "Month" },
                { key: "year", label: "Year" },
              ].map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setAdsRange(r.key)}
                  className={`px-2 py-1 text-[11px] rounded border ${adsRange === r.key ? "bg-txt-black text-txt-white border-txt-black" : "bg-white text-txt-gray border-txt-light"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end gap-1 h-36 overflow-x-auto">
            {(stats.platformAdViewsSeries || []).map((d, idx) => {
              const max = Math.max(1, ...(stats.platformAdViewsSeries || []).map((x) => x.views || 0));
              const h = Math.round(((d.views || 0) / max) * 100);
              const dense = (stats.platformAdViewsSeries || []).length > 12;
              const showLabel = !dense || idx % Math.ceil((stats.platformAdViewsSeries || []).length / 12) === 0;
              return (
                <div key={`${d.date}-${idx}`} className="flex-1 flex flex-col items-center gap-1 min-w-[10px]">
                  {!dense && <div className="text-[10px] text-txt-gray">{d.views || 0}</div>}
                  <div className="w-full bg-txt-light rounded-t-md flex items-end" style={{ height: "96px" }}>
                    <div
                      className="w-full bg-txt-black/70 rounded-t-md"
                      style={{ height: `${Math.max((d.views || 0) > 0 ? 6 : 2, h)}%` }}
                      title={`${d.date}: ${d.views || 0} views`}
                    />
                  </div>
                  <div className="text-[9px] text-txt-gray truncate w-full text-center">{showLabel ? String(d.date) : ""}</div>
                </div>
              );
            })}
            {(!stats.platformAdViewsSeries || stats.platformAdViewsSeries.length === 0) && (
              <div className="text-sm text-txt-gray">No ad view data yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Logs */}
      <div className="txt-card p-6 mt-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-4">Recent Activity Logs</h3>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {logs.map((log, i) => (
            <div key={i} className="txt-card p-3 flex items-start gap-3">
              <div className="text-sm font-medium text-txt-black">{log.action}</div>
              <div className="ml-3 flex-1">
                <p className="text-xs text-tgt-gray">{log.target}</p>
                <p className="text-txt-gray text-xs">{log.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // --- Users Management ---
  const renderUsers = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">User Management</h2>

      <div className="txt-card p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={usersSearch}
            onChange={(e) => setUsersSearch(e.target.value)}
            placeholder="Search users (username, displayName, email)..."
            className="txt-input sm:col-span-2"
          />
          <button className="txt-btn txt-btn-outline txt-btn-sm" onClick={() => { setUsersPage(1); fetchUsers(); }}>
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto txt-card">
        <table className="w-full text-sm text-txt-gray">
          <thead>
            <tr className="border-b border-txt-light">
              <th className="text-left p-3 text-txt-black">Username</th>
              <th className="text-left p-3 text-txt-black">Display Name</th>
              <th className="text-left p-3 text-txt-black">Email</th>
              <th className="text-left p-3 text-txt-black">Role</th>
              <th className="text-left p-3 text-txt-black">Status</th>
              <th className="text-left p-3 text-txt-black">Appeal</th>
              <th className="text-left p-3 text-txt-black">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr className="border-b border-txt-light">
                <td colSpan={7} className="text-center text-txt-gray py-8">No users found.</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u._id} className="border-b border-txt-light">
                  <td className="p-3">@{u.username}</td>
                  <td className="p-3">{u.displayName || "-"}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3">{u.role}</td>
                  <td className="p-3">{u.isActive ? "Active" : "Suspended"}{u.isDeactivated ? " (Deactivated)" : ""}</td>
                  <td className="p-3">{!u.isActive && u.suspensionAppealStatus === "pending" ? <span className="text-amber-700 font-medium">Waiting review</span> : (u.suspensionAppealStatus || "none")}</td>
                  <td className="p-3">
                    {u.role !== "admin" && (
                      u.isActive ? (
                        <button className="txt-btn txt-btn-outline txt-btn-sm" onClick={async () => { await api.post(`/admin/users/${u._id}/suspend`); fetchUsers(); }}>Suspend</button>
                      ) : (
                        <button className="txt-btn txt-btn-outline txt-btn-sm" onClick={async () => { await api.post(`/admin/users/${u._id}/restore`); fetchUsers(); }}>Restore</button>
                      )
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3 text-xs text-txt-gray">Total: {usersTotal}</div>
    </div>
  );

  // --- Posts Management ---
  const renderPosts = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Content Management</h2>

      <div className="txt-card p-4 mb-6 flex gap-3">
        <input
          type="text"
          value={postsSearch}
          onChange={(e) => setPostsSearch(e.target.value)}
          placeholder="Search posts (content)..."
          className="txt-input flex-1"
        />
        <button className="txt-btn txt-btn-primary txt-btn-sm" onClick={() => { setPostsPage(1); fetchPosts(); }}>Search</button>
      </div>

      <div className="overflow-x-auto txt-card">
        <table className="w-full text-sm text-txt-gray">
          <thead>
            <tr className="border-b border-txt-light">
              <th className="text-left p-3 text-txt-black">Author</th>
              <th className="text-left p-3 text-txt-black">Content</th>
              <th className="text-left p-3 text-txt-black">Views</th>
              <th className="text-left p-3 text-txt-black">Boosted</th>
              <th className="text-left p-3 text-txt-black">Actions</th>
            </tr>
          </thead>
          <tbody>
            {posts.length === 0 ? (
              <tr className="border-b border-txt-light">
                <td colSpan={5} className="text-center text-txt-gray py-8">No posts found.</td>
              </tr>
            ) : (
              posts.map((p) => (
                <tr key={p._id} className="border-b border-txt-light">
                  <td className="p-3">@{p.user?.username || "user"}</td>
                  <td className="p-3 max-w-xs truncate">{p.content}</td>
                  <td className="p-3">{p.viewsCount || 0}</td>
                  <td className="p-3">{p.isBoosted ? "Yes" : "No"}</td>
                  <td className="p-3">
                    <button className="txt-btn txt-btn-outline txt-btn-sm" onClick={async () => { await api.post(`/admin/posts/${p._id}/delete`); fetchPosts(); }}>Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3 text-xs text-txt-gray">Total: {postsTotal}</div>
    </div>
  );

  // --- Advertisement Management ---
  const saveAdsEarningsConfig = async () => {
    setAdsConfigMsg("");
    try {
      await api.post("/admin/config", { key: "adPayPer100kViewsUsd", value: Number(adsEarningsConfig.adPayPer100kViewsUsd) });
      const res = await api.post("/admin/config", { key: "creatorSharePercent", value: Number(adsEarningsConfig.creatorSharePercent) });
      const cfg = res.data?.config || {};
      setAdsEarningsConfig({
        adPayPer100kViewsUsd: cfg.adPayPer100kViewsUsd ?? adsEarningsConfig.adPayPer100kViewsUsd,
        creatorSharePercent: cfg.creatorSharePercent ?? adsEarningsConfig.creatorSharePercent,
        platformSharePercent: cfg.platformSharePercent ?? (100 - Number(adsEarningsConfig.creatorSharePercent)),
      });
      setAdsConfigMsg("Saved.");
    } catch (err) {
      setAdsConfigMsg(err.response?.data?.message || "Failed to save config.");
    }
  };

  const toggleAdsPreview = async () => {
    const next = !adsPreviewEnabled;
    setAdsPreviewEnabled(next);
    try {
      const res = await api.post("/admin/config", { key: "adsPreviewEnabled", value: next });
      const cfg = res.data?.config || {};
      const enabled = !!cfg.adsPreviewEnabled;
      setAdsPreviewEnabled(enabled);
      localStorage.setItem("adsPreviewEnabled", enabled ? "true" : "false");
      setAdsConfigMsg(enabled ? "Ads preview enabled (admin only)." : "Ads preview disabled.");
    } catch (err) {
      setAdsPreviewEnabled(!next);
      setAdsConfigMsg(err.response?.data?.message || "Failed to update ads preview.");
    }
  };

  const renderAds = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Advertisement Management</h2>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Ads Earnings Config</h3>
        <p className="text-xs text-txt-gray mb-4">Set ad pay rate and revenue split. Earnings estimate = (views / 100000) × ad pay × creator %.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Ad pay per 100k views (USD)</label>
            <input type="number" step="0.01" min="0" className="txt-input" value={adsEarningsConfig.adPayPer100kViewsUsd}
              onChange={(e)=>setAdsEarningsConfig({...adsEarningsConfig, adPayPer100kViewsUsd: e.target.value})} />
          </div>
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Creator share %</label>
            <input type="number" step="1" min="0" max="100" className="txt-input" value={adsEarningsConfig.creatorSharePercent}
              onChange={(e)=>{ const v=e.target.value; setAdsEarningsConfig({...adsEarningsConfig, creatorSharePercent:v, platformSharePercent: Math.max(0,100-Number(v||0))}); }} />
          </div>
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Platform share %</label>
            <input type="number" className="txt-input" value={adsEarningsConfig.platformSharePercent} readOnly />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" className="btn-primary" onClick={saveAdsEarningsConfig}>Save Ads Config</button>
          {adsConfigMsg && <span className="text-sm text-txt-gray">{adsConfigMsg}</span>}
        </div>
      </div>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Temporary Ads Preview</h3>
        <p className="text-xs text-txt-gray mb-4">
          Shows a temporary ads layout preview so you can see where ads will appear. This does not change realtime/actual AdSense ads.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleAdsPreview}
            className={`px-4 py-2 rounded-md text-sm font-medium border ${adsPreviewEnabled ? "bg-txt-black text-txt-white border-txt-black" : "bg-white text-txt-black border-txt-light"}`}
          >
            {adsPreviewEnabled ? "Preview ON" : "Preview OFF"}
          </button>
          <span className="text-sm text-txt-gray">
            {adsPreviewEnabled ? "Temporary ads preview is visible to users." : "Temporary ads preview is hidden."}
          </span>
        </div>
      </div>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Current Configuration</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Free Posts per Window</div>
            <div className="font-medium">{adConfig.freePostsPerWindow}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Post Character Limit</div>
            <div className="font-medium">{adConfig.postCharacterLimit}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Creator Revenue %</div>
            <div className="font-medium">{adConfig.creatorRevenuePercent}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Platform Revenue %</div>
            <div className="font-medium">{adConfig.platformRevenuePercent}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Reader Reward Pool %</div>
            <div className="font-medium">{adConfig.readerRewardPoolPercent}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Min Withdrawal Amount</div>
            <div className="font-medium">${adConfig.minimumWithdrawalAmount}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Max Boosted Posts/Day</div>
            <div className="font-medium">{adConfig.maxBoostedPostsPerDay}</div>
          </div>
          <div>
            <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Boost Daily Budget</div>
            <div className="font-medium">${adConfig.boostStartingDailyBudget}</div>
          </div>
        </div>
      </div>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Update Configuration</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = {
              freePostsPerWindow: parseInt(document.getElementById("freePosts").value),
              postCharacterLimit: parseInt(document.getElementById("postChars").value),
              creatorRevenuePercent: parseInt(document.getElementById("creatorPct").value),
              platformRevenuePercent: parseInt(document.getElementById("platformPct").value),
              readerRewardPoolPercent: parseInt(document.getElementById("rewardPct").value),
              minimumWithdrawalAmount: parseFloat(document.getElementById("minWithdraw").value),
              payoutIntervalDays: parseInt(document.getElementById("payoutIntervalDays").value),
              maxBoostedPostsPerDay: parseInt(document.getElementById("maxBoost").value),
              boostStartingDailyBudget: parseFloat(document.getElementById("boostBudget").value),
            };
            (async () => {
              try {
                for (const [key, value] of Object.entries(data)) {
                  await api.post("/admin/config", { key, value });
                }
                setAdFormErrors({});
                setAdConfig((prev) => ({ ...prev, ...data }));
                fetchData();
              } catch (err) {
                console.error("Config save failed", err);
              }
            })();
          }}
        >
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Free Posts per Window</label>
              <input
                type="number"
                id="freePosts"
                defaultValue={adConfig.freePostsPerWindow}
                className="txt-input"
                min="1"
                max="50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Post Character Limit</label>
              <input
                type="number"
                id="postChars"
                defaultValue={adConfig.postCharacterLimit}
                className="txt-input"
                min="10"
                max="5000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Creator Revenue %</label>
              <input
                type="number"
                id="creatorPct"
                defaultValue={adConfig.creatorRevenuePercent}
                className="txt-input"
                min="10"
                max="90"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Platform Revenue %</label>
              <input
                type="number"
                id="platformPct"
                defaultValue={adConfig.platformRevenuePercent}
                className="txt-input"
                min="10"
                max="90"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Reader Reward Pool %</label>
              <input
                type="number"
                id="rewardPct"
                defaultValue={adConfig.readerRewardPoolPercent}
                className="txt-input"
                min="1"
                max="30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Minimum Withdrawal Amount</label>
              <input
                type="number"
                id="minWithdraw"
                defaultValue={adConfig.minimumWithdrawalAmount}
                className="txt-input"
                step="0.01"
                min="0.50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Payout Schedule</label>
              <select id="payoutIntervalDays" defaultValue={adConfig.payoutIntervalDays || 7} className="txt-input">
                <option value={7}>Weekly (7 days)</option>
                <option value={15}>Every 15 days</option>
                <option value={30}>Monthly (30 days)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Max Boosted Posts per Day</label>
              <input
                type="number"
                id="maxBoost"
                defaultValue={adConfig.maxBoostedPostsPerDay}
                className="txt-input"
                min="1"
                max="20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Boost Starting Daily Budget</label>
              <input
                type="number"
                id="boostBudget"
                defaultValue={adConfig.boostStartingDailyBudget}
                className="txt-input"
                step="any"
                min="0"
              />
            </div>
          </div>
          <button type="submit" className="txt-btn txt-btn-primary txt-btn-full w-full">
            Save Configuration
          </button>
          {adFormErrors?.message && (
            <div className="mt-3 p-3 bg-red-50 text-sm">{adFormErrors.message}</div>
          )}
        </form>
      </div>
    </div>
  );

  // --- Creators ---
  const renderCreators = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Creator Earnings</h2>
      <div className="overflow-x-auto txt-card">
        <table className="w-full text-sm text-txt-gray">
          <thead>
            <tr className="border-b border-txt-light">
              <th className="text-left p-3 text-txt-black">Creator</th>
              <th className="text-left p-3 text-txt-black">Post</th>
              <th className="text-left p-3 text-txt-black">Qualified Views</th>
              <th className="text-left p-3 text-txt-black">Amount</th>
              <th className="text-left p-3 text-txt-black">Status</th>
            </tr>
          </thead>
          <tbody>
            {creators.length === 0 ? (
              <tr className="border-b border-txt-light"><td colSpan={5} className="text-center text-txt-gray py-8">No creator earnings records yet.</td></tr>
            ) : creators.map((e) => (
              <tr key={e._id} className="border-b border-txt-light">
                <td className="p-3">@{e.user?.username || "user"}</td>
                <td className="p-3 max-w-xs truncate">{e.post?.content || "-"}</td>
                <td className="p-3">{e.qualifiedViews || 0}</td>
                <td className="p-3">${Number(e.amount || 0).toFixed(4)}</td>
                <td className="p-3">{e.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3"><button className="txt-btn txt-btn-outline txt-btn-sm" onClick={fetchCreators}>Refresh</button></div>
    </div>
  );

  // --- Rewards ---
  const renderRewards = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Reader Rewards Management</h2>
      <div className="txt-card p-6">
        <p className="text-txt-gray">
          Rewards system would show daily missions, reward allocations, funded pool status, and configuration options.
        </p>
      </div>
    </div>
  );

  // --- Boost ---
  const renderBoost = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Boost Campaign Management</h2>
      <div className="txt-card p-6">
        <p className="text-txt-gray">
          Boost campaigns would show active/boost/paused/cancelled campaigns with spending stats, refund reviews, and pause/cancel controls.
        </p>
      </div>
    </div>
  );

  // --- Finance ---
  const renderFinance = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Financial Administration</h2>
      <div className="txt-card p-6">
        <p className="text-txt-gray">
          Financial administration would list all platform transactions with filtering, search, and reconciliation options.
        </p>
      </div>
    </div>
  );

  // --- Platform Config ---
  const renderConfig = () => (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Platform Configuration</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-5 sm:mb-8">
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Free Posts per Window</div>
          <div className="font-medium">{adConfig.freePostsPerWindow}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Post Character Limit</div>
          <div className="font-medium">{adConfig.postCharacterLimit}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Creator Revenue %</div>
          <div className="font-medium">{adConfig.creatorRevenuePercent}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Platform Revenue %</div>
          <div className="font-medium">{adConfig.platformRevenuePercent}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Reader Reward Pool %</div>
          <div className="font-medium">{adConfig.readerRewardPoolPercent}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Minimum Withdrawal</div>
          <div className="font-medium">${adConfig.minimumWithdrawalAmount}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Max Boosted Posts/Day</div>
          <div className="font-medium">{adConfig.maxBoostedPostsPerDay}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Boost Daily Budget</div>
          <div className="font-medium">${adConfig.boostStartingDailyBudget}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Mission Target Min</div>
          <div className="font-medium">{adConfig.missionTargetMin}</div>
        </div>
        <div>
          <div className="text-txt-gray text-xs uppercase tracking-wider mb-1">Mission Target Max</div>
          <div className="font-medium">{adConfig.missionTargetMax}</div>
        </div>
      </div>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Site Info (Info Pages)</h3>
        <p className="text-xs text-txt-gray mb-4">These values are shown on About / Privacy / Terms / Guidelines / Contact / Cookie Policy pages.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Website</label>
            <input
              type="text"
              className="txt-input"
              value={adConfig.siteWebsite || ""}
              onChange={(e) => setAdConfig((prev) => ({ ...prev, siteWebsite: e.target.value }))}
              placeholder="https://txtearn.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Contact Email</label>
            <input
              type="email"
              className="txt-input"
              value={adConfig.siteContactEmail || ""}
              onChange={(e) => setAdConfig((prev) => ({ ...prev, siteContactEmail: e.target.value }))}
              placeholder="textearn@gmail.com"
            />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            className="btn-primary text-sm"
            onClick={async () => {
              try {
                await api.post("/admin/config", { key: "siteWebsite", value: adConfig.siteWebsite || "" });
                const res = await api.post("/admin/config", { key: "siteContactEmail", value: adConfig.siteContactEmail || "" });
                const cfg = res.data?.config || {};
                setAdConfig((prev) => ({ ...prev, ...cfg }));
                const nextSite = {
                  siteWebsite: cfg.siteWebsite || adConfig.siteWebsite || "https://txtearn.com",
                  siteContactEmail: cfg.siteContactEmail || adConfig.siteContactEmail || "textearn@gmail.com",
                };
                localStorage.setItem("siteSettings", JSON.stringify(nextSite));
                window.dispatchEvent(new Event("site-settings-updated"));
                alert("Site info saved.");
              } catch (err) {
                alert(err.response?.data?.message || "Failed to save site info.");
              }
            }}
          >
            Save Site Info
          </button>
        </div>
      </div>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Platform Configuration Controls</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = {
              freePostsPerWindow: parseInt(document.getElementById("freePosts").value),
              postCharacterLimit: parseInt(document.getElementById("postChars").value),
              creatorRevenuePercent: parseInt(document.getElementById("creatorPct").value),
              platformRevenuePercent: parseInt(document.getElementById("platformPct").value),
              readerRewardPoolPercent: parseInt(document.getElementById("rewardPct").value),
              minimumWithdrawalAmount: parseFloat(document.getElementById("minWithdraw").value),
              payoutIntervalDays: parseInt(document.getElementById("payoutIntervalDays").value),
              maxBoostedPostsPerDay: parseInt(document.getElementById("maxBoost").value),
              boostStartingDailyBudget: parseFloat(document.getElementById("boostBudget").value),
            };
            api.post("/admin/config", data).then(() => {
              setAdFormErrors({});
              fetchData();
            });
          }}
        >
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Free Posts per Window</label>
              <input
                type="number"
                id="freePosts"
                defaultValue={adConfig.freePostsPerWindow}
                className="txt-input"
                min="1"
                max="50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Post Character Limit</label>
              <input
                type="number"
                id="postChars"
                defaultValue={adConfig.postCharacterLimit}
                className="txt-input"
                min="10"
                max="5000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Creator Revenue %</label>
              <input
                type="number"
                id="creatorPct"
                defaultValue={adConfig.creatorRevenuePercent}
                className="txt-input"
                min="10"
                max="90"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Platform Revenue %</label>
              <input
                type="number"
                id="platformPct"
                defaultValue={adConfig.platformRevenuePercent}
                className="txt-input"
                min="10"
                max="90"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Reader Reward Pool %</label>
              <input
                type="number"
                id="rewardPct"
                defaultValue={adConfig.readerRewardPoolPercent}
                className="txt-input"
                min="1"
                max="30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Minimum Withdrawal Amount</label>
              <input
                type="number"
                id="minWithdraw"
                defaultValue={adConfig.minimumWithdrawalAmount}
                className="txt-input"
                step="0.01"
                min="0.50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Max Boosted Posts per Day</label>
              <input
                type="number"
                id="maxBoost"
                defaultValue={adConfig.maxBoostedPostsPerDay}
                className="txt-input"
                min="1"
                max="20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Boost Starting Daily Budget</label>
              <input
                type="number"
                id="boostBudget"
                defaultValue={adConfig.boostStartingDailyBudget}
                className="txt-input"
                step="any"
                min="0"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Mission Target Min</label>
              <input
                type="number"
                id="missionMin"
                defaultValue={adConfig.missionTargetMin}
                className="txt-input"
                min="1"
                max="50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">Mission Target Max</label>
              <input
                type="number"
                id="missionMax"
                defaultValue={adConfig.missionTargetMax}
                className="txt-input"
                min="1"
                max="200"
              />
            </div>
          </div>
          <button type="submit" className="txt-btn txt-btn-primary txt-btn-full w-full">
            Save Configuration
          </button>
        </form>
      </div>
    </div>
  );

  // --- Default: show dashboard ---
  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  // Render the selected section
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <div className="px-4 pt-4 mb-4">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {[
            { key: "dashboard", label: "Dashboard" },
            { key: "users", label: "Users" },
            { key: "posts", label: "Posts" },
            { key: "ads", label: "Ads" },
            { key: "creators", label: "Creators" },
            { key: "config", label: "Config" },
          ].map((item) => (
            <button
              key={item.key}
              className={`txt-btn ${section === item.key ? "txt-btn-primary" : "txt-btn-outline"} txt-btn-sm shrink-0 whitespace-nowrap`}
              onClick={() => setSection(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section Content */}
      {section === "dashboard" && renderDashboard()}
      {section === "users" && renderUsers()}
      {section === "posts" && renderPosts()}
      {section === "ads" && renderAds()}
      {section === "creators" && renderCreators()}
      {section === "rewards" && renderRewards()}
      {section === "boost" && renderBoost()}
      {section === "finance" && renderFinance()}
      {section === "config" && renderConfig()}
    </div>
  );
};

export default AdminDashboard;