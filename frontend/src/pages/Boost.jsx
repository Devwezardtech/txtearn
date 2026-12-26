import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const DEFAULT_BOOST_CONFIG = {
  startingDailyBudget: 0.29,
  durationOptions: [1, 3, 7, 14, 30],
};

const formatBudgetValue = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(DEFAULT_BOOST_CONFIG.startingDailyBudget);
  // Avoid scientific notation for small admin-set values
  if (Math.abs(num) >= 1) return String(num);
  return num.toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
};

const formatUsd = (v) => {
  const n = Number(v) || 0;
  if (n === 0) return "$0.00";
  if (n > 0 && n < 0.01) return `$${n.toFixed(8).replace(/0+$/, "").replace(/\.$/, ".00")}`;
  return `$${n.toFixed(2)}`;
};

const BoostPage = ({ initialPostId = "" }) => {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [myPosts, setMyPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [newPostId, setNewPostId] = useState(initialPostId || "");
  const [boostConfig, setBoostConfig] = useState(DEFAULT_BOOST_CONFIG);
  const [newBudget, setNewBudget] = useState(String(DEFAULT_BOOST_CONFIG.startingDailyBudget));
  const [budgetTouched, setBudgetTouched] = useState(false);
  const [newDuration, setNewDuration] = useState(1);
  const [message, setMessage] = useState("");

  // Payment modal
  const [payModal, setPayModal] = useState({ open: false, campaign: null });
  const [paymentMethod, setPaymentMethod] = useState("earnings");
  const [earningsInfo, setEarningsInfo] = useState(null);
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    if (user) {
      fetchBoostConfig({ forceSyncBudget: true });
      fetchCampaigns();
      fetchMyPosts();
    } else {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (initialPostId) setNewPostId(String(initialPostId));
  }, [initialPostId]);

  // Realtime: pick up admin config changes (boost daily budget etc.)
  useEffect(() => {
    if (!user) return;
    const t = setInterval(() => {
      fetchBoostConfig();
      fetchCampaigns();
    }, 10000);
    return () => clearInterval(t);
  }, [user, budgetTouched]);

  const fetchCampaigns = async () => {
    try {
      const res = await api.get("/boost/me");
      setCampaigns(res.data.campaigns || []);
    } catch (err) {
      console.error("Failed to fetch boost campaigns:", err);
      setMessage(err.response?.data?.message || "Failed to load campaigns.");
    } finally {
      setLoading(false);
    }
  };

  const fetchMyPosts = async () => {
    try {
      const res = await api.get("/users/me/posts?limit=50");
      setMyPosts((res.data.posts || []).filter((p) => !p.isDeleted));
    } catch (err) {
      console.error("Failed to fetch posts:", err);
    }
  };

  const fetchBoostConfig = async ({ forceSyncBudget = false } = {}) => {
    try {
      const res = await api.get("/boost/config");
      const cfg = res.data?.config || {};
      const next = {
        startingDailyBudget: Number(cfg.boostStartingDailyBudget ?? DEFAULT_BOOST_CONFIG.startingDailyBudget),
        durationOptions: Array.isArray(cfg.durationOptions) && cfg.durationOptions.length ? cfg.durationOptions : DEFAULT_BOOST_CONFIG.durationOptions,
      };
      setBoostConfig(next);
      setNewBudget((prevBudget) => {
        if (!forceSyncBudget && budgetTouched) return prevBudget;
        return formatBudgetValue(next.startingDailyBudget);
      });
    } catch (err) {
      console.error("Failed to fetch boost config:", err);
    }
  };

  const fetchEarningsInfo = async () => {
    setEarningsLoading(true);
    try {
      const res = await api.get("/earnings/dashboard");
      const d = res.data?.dashboard || {};
      setEarningsInfo({
        estimatedEarnings: Number(d.estimatedEarnings || 0),
        estimatedEarningsGross: Number(d.estimatedEarningsGross || 0),
        earningsBoostSpent: Number(d.earningsBoostSpent || 0),
        availableEarnings: Number((d.availableEarnings ?? d.estimatedEarnings) || 0),
        totalPostViews: Number(d.totalPostViews || 0),
      });
    } catch (err) {
      console.error("Failed to fetch earnings:", err);
      setEarningsInfo(null);
      setPayError(err.response?.data?.message || "Failed to load earnings balance.");
    } finally {
      setEarningsLoading(false);
    }
  };

  const openPayModal = async (campaign) => {
    setPayError("");
    setMessage("");
    setPaymentMethod("earnings");
    setPayModal({ open: true, campaign });
    await fetchEarningsInfo();
  };

  const closePayModal = () => {
    if (payingId) return;
    setPayModal({ open: false, campaign: null });
    setPayError("");
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!newPostId) {
      setMessage("Please select a post to boost.");
      return;
    }
    const minBudget = Number(boostConfig.startingDailyBudget || 0);
    const dailyBudget = Number(newBudget);
    if (!Number.isFinite(dailyBudget) || dailyBudget <= 0) {
      setMessage("Please enter a valid daily budget.");
      return;
    }
    if (dailyBudget + 1e-9 < minBudget) {
      setMessage(`Daily budget must be at least $${minBudget}/day.`);
      return;
    }
    setCreatingCampaign(true);
    setMessage("");
    try {
      const res = await api.post("/boost", {
        postId: newPostId,
        budget: dailyBudget,
        durationDays: parseInt(newDuration, 10) || 1,
      });
      setMessage(res.data?.message || "Boost campaign created.");
      setNewPostId("");
      setBudgetTouched(false);
      setNewBudget(formatBudgetValue(boostConfig.startingDailyBudget));
      setNewDuration(1);
      fetchCampaigns();
      fetchBoostConfig({ forceSyncBudget: true });
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to create boost campaign.");
    } finally {
      setCreatingCampaign(false);
    }
  };

  const handleCancelCampaign = async (campaignId) => {
    try {
      await api.post(`/boost/${campaignId}/cancel`);
      fetchCampaigns();
    } catch (err) {
      console.error("Failed to cancel campaign:", err);
      setMessage(err.response?.data?.message || "Failed to cancel campaign.");
    }
  };

  const handleConfirmPay = async () => {
    const campaign = payModal.campaign;
    if (!campaign?._id) return;
    setPayError("");
    setMessage("");

    if (paymentMethod === "bank" || paymentMethod === "paymongo") {
      setPayError("Bank / PayMongo payment is coming soon. Please use your earnings for now.");
      return;
    }

    const budget = Number(campaign.budget || 0);
    const available = Number(earningsInfo?.availableEarnings || 0);
    if (paymentMethod === "earnings" && available + 1e-9 < budget) {
      setPayError("Insufficient earnings balance. You cannot boost this post with earnings yet.");
      return;
    }

    setPayingId(campaign._id);
    try {
      const res = await api.post(`/boost/${campaign._id}/pay`, { paymentMethod });
      const updated = res.data?.campaign;
      if (updated?._id) {
        setCampaigns((prev) => prev.map((c) => (c._id === campaign._id ? { ...c, ...updated, status: "active" } : c)));
      }
      if (res.data?.earningsBalance) {
        setEarningsInfo((prev) => ({ ...(prev || {}), ...res.data.earningsBalance }));
      }
      setMessage(res.data?.message || "Payment successful. Campaign is now active.");
      setPayModal({ open: false, campaign: null });
      fetchCampaigns();
    } catch (err) {
      console.error("Failed to pay campaign:", err);
      const msg = err.response?.data?.message || "Failed to pay for boost.";
      setPayError(msg);
      setMessage(msg);
      fetchCampaigns(); // restore real state
    } finally {
      setPayingId(null);
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  const totalBudget = campaigns.reduce((sum, c) => sum + (c.budget || 0), 0);
  const totalSpent = campaigns.reduce((sum, c) => sum + (c.spent || 0), 0);
  const selectedCampaign = payModal.campaign;
  const selectedBudget = Number(selectedCampaign?.budget || 0);
  const availableEarnings = Number(earningsInfo?.availableEarnings || 0);
  const insufficientEarnings = paymentMethod === "earnings" && !!earningsInfo && availableEarnings + 1e-9 < selectedBudget;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Boost Campaigns</h2>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Create Boost
        </h3>
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Select post</label>
            <select className="txt-input" value={newPostId} onChange={(e) => setNewPostId(e.target.value)}>
              <option value="">Choose one of your posts</option>
              {myPosts.map((p) => (
                <option key={p._id} value={p._id}>
                  {(p.content || "").slice(0, 60)}{(p.content || "").length > 60 ? "..." : ""}
                </option>
              ))}
            </select>
            {myPosts.length === 0 && (
              <p className="text-xs text-txt-gray mt-1">No posts found. Create a post first.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Daily budget (USD)</label>
            <input
              type="number"
              min={boostConfig.startingDailyBudget}
              step="any"
              value={newBudget}
              onChange={(e) => { setBudgetTouched(true); setNewBudget(e.target.value); }}
              className="txt-input"
              placeholder={`$${formatBudgetValue(boostConfig.startingDailyBudget)} per day`}
              required
            />

          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Duration (days)</label>
            <select className="txt-input" value={newDuration} onChange={(e) => setNewDuration(parseInt(e.target.value, 10))}>
              {boostConfig.durationOptions.map((d) => (
                <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="txt-btn txt-btn-primary txt-btn-full w-full" disabled={creatingCampaign}>
            {creatingCampaign ? "Creating..." : "Launch Boost"}
          </button>
          {message && <p className="text-sm text-txt-gray">{message}</p>}
        </form>
      </div>

      <div className="space-y-4">
        {campaigns.length === 0 ? (
          <div className="txt-empty-state">
            <div className="txt-empty-icon">
              <svg className="w-8 h-8 text-txt-gray" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2L3 14h9l-1 8 9-5L13 2Z" />
              </svg>
            </div>
            <div>
              <div className="text-lg font-medium text-txt-black mb-1">No boost campaigns yet</div>
              <div className="text-sm text-txt-gray">Select one of your posts and launch a boost.</div>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Your Campaigns</h3>
            <div className="space-y-3">
              {campaigns.map((c) => {
                const progressPct = c.budget > 0 ? Math.min(100, Math.round(((c.spent || 0) / c.budget) * 100)) : 0;
                const isExpired = c.endDate ? new Date() > new Date(c.endDate) : false;
                const postText = c.post?.content || "Post";
                return (
                  <div key={c._id} className="txt-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-txt-black truncate">{postText}</p>
                        <p className="text-xs text-txt-gray mt-1">
                          {c.durationDays || 1} day{(c.durationDays || 1) > 1 ? "s" : ""} · Budget {formatUsd(c.budget || 0)} · Spent {formatUsd(c.spent || 0)}
                        </p>
                        <p className="text-xs text-txt-gray mt-1">
                          Status: <span className={c.status === "active" ? "text-green-600 font-medium" : c.status === "pending_payment" ? "text-amber-700 font-medium" : "text-txt-gray font-medium"}>{c.status || "unknown"}</span>
                          {isExpired ? " (expired)" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {c.status === "pending_payment" && (
                          <button onClick={() => openPayModal(c)} disabled={payingId === c._id} className="txt-btn txt-btn-primary txt-btn-sm flex items-center gap-1 disabled:opacity-60" title="Pay for this boost">
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="2" y="5" width="20" height="14" rx="2" />
                              <line x1="2" y1="10" x2="22" y2="10" />
                            </svg>
                            {payingId === c._id ? "Paying..." : "Pay"}
                          </button>
                        )}
                        {(c.status === "active" || c.status === "pending_payment") && (
                          <button onClick={() => handleCancelCampaign(c._id)} className="txt-btn txt-btn-danger txt-btn-sm">
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-txt-light overflow-hidden">
                      <div className="h-full rounded-full bg-brand-primary" style={{ width: `${progressPct}%` }} />
                    </div>
                    <div className="mt-1 text-xs text-txt-gray">{progressPct}% spent</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-8 p-4 rounded-lg border border-txt-light bg-white text-sm">
        <h4 className="font-medium text-txt-black mb-2">Boost Summary</h4>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="font-bold">{formatUsd(totalBudget)}</div>
            <div className="text-txt-gray text-xs">Total Budget</div>
          </div>
          <div>
            <div className="font-bold text-red-600">{formatUsd(totalSpent)}</div>
            <div className="text-txt-gray text-xs">Total Spent</div>
          </div>
          <div>
            <div className="font-bold text-green-600">{formatUsd(Math.max(0, totalBudget - totalSpent))}</div>
            <div className="text-txt-gray text-xs">Remaining</div>
          </div>
        </div>
      </div>

      {payModal.open && selectedCampaign && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Pay for boost">
          <div className="w-full max-w-md bg-white rounded-xl border border-txt-light shadow-xl">
            <div className="p-5 border-b border-txt-light flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-txt-black">Pay for Boost</h3>
                <p className="text-sm text-txt-gray mt-1">Choose a payment method to activate this campaign.</p>
              </div>
              <button type="button" onClick={closePayModal} className="text-txt-gray hover:text-txt-black text-sm" disabled={!!payingId}>Close</button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-lg border border-txt-light bg-txt-light/20 p-3">
                <div className="text-sm font-medium text-txt-black truncate">{selectedCampaign.post?.content || "Boosted post"}</div>
                <div className="text-xs text-txt-gray mt-1">
                  {selectedCampaign.durationDays || 1} day{(selectedCampaign.durationDays || 1) > 1 ? "s" : ""} · Budget {formatUsd(selectedBudget)}
                </div>
              </div>

              <div className="space-y-2">
                <label className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${paymentMethod === "earnings" ? "border-txt-black bg-txt-light/20" : "border-txt-light"}`}>
                  <input
                    type="radio"
                    name="boostPaymentMethod"
                    value="earnings"
                    checked={paymentMethod === "earnings"}
                    onChange={() => setPaymentMethod("earnings")}
                    className="mt-1"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-txt-black">Use my earnings</div>
                    <div className="text-xs text-txt-gray">Pay this boost using your creator earnings balance.</div>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-lg border border-txt-light opacity-70 cursor-not-allowed">
                  <input type="radio" name="boostPaymentMethod" value="bank" disabled className="mt-1" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-txt-black">Online bank / PayMongo</div>
                    <div className="text-xs text-txt-gray">Coming soon.</div>
                  </div>
                </label>
              </div>

              <div className="rounded-lg border border-txt-light p-3 bg-white">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-txt-gray">Your earnings balance</span>
                  <span className="text-sm font-semibold text-txt-black">
                    {earningsLoading ? "Loading..." : formatUsd(availableEarnings)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 mt-2">
                  <span className="text-sm text-txt-gray">Boost cost</span>
                  <span className="text-sm font-semibold text-txt-black">{formatUsd(selectedBudget)}</span>
                </div>
                {!earningsLoading && earningsInfo && (
                  <div className="mt-2 text-xs text-txt-gray">
                    Estimated earnings: {formatUsd(earningsInfo.estimatedEarningsGross)} · Already used for boosts: {formatUsd(earningsInfo.earningsBoostSpent)}
                  </div>
                )}
                {insufficientEarnings && (
                  <div className="mt-3 text-sm text-red-600">
                    Insufficient earnings balance. You need {formatUsd(selectedBudget)} but only have {formatUsd(availableEarnings)} available.
                  </div>
                )}
              </div>

              {payError && <div className="text-sm text-red-600">{payError}</div>}
            </div>

            <div className="p-5 border-t border-txt-light flex items-center justify-end gap-2">
              <button type="button" onClick={closePayModal} className="txt-btn" disabled={!!payingId}>Cancel</button>
              <button
                type="button"
                onClick={handleConfirmPay}
                className="txt-btn txt-btn-primary disabled:opacity-60"
                disabled={!!payingId || earningsLoading || (paymentMethod === "earnings" && insufficientEarnings)}
              >
                {payingId ? "Processing..." : "Confirm & Pay"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BoostPage;
