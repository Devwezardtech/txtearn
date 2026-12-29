import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

const EarningsPage = () => {
  const { user } = useAuth();
  const socket = useSocket();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewsRange, setViewsRange] = useState("7d");
  const [viewsStats, setViewsStats] = useState({ totalViews: 0, totalAllTime: 0, series: [] });
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawStep, setWithdrawStep] = useState("method"); // method | gcash | confirm | success
  const [payoutMethod, setPayoutMethod] = useState({ provider: "", gcashNumber: "", gcashName: "" });
  const [gcashNumber, setGcashNumber] = useState("");
  const [gcashName, setGcashName] = useState("");
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [payoutError, setPayoutError] = useState("");
  const [payoutSavedMsg, setPayoutSavedMsg] = useState("");
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [latestWithdrawal, setLatestWithdrawal] = useState(null);

  useEffect(() => {
    fetchDashboard();
    const t = setInterval(fetchDashboard, 10000);
    return () => clearInterval(t);
  }, [user]);

  useEffect(() => {
    fetchViewsStats(viewsRange);
    const t = setInterval(() => fetchViewsStats(viewsRange), 10000);
    return () => clearInterval(t);
  }, [user, viewsRange]);

  useEffect(() => {
    if (!socket) return;
    const onWithdrawalUpdated = () => {
      fetchDashboard();
      loadLatestWithdrawal();
    };
    socket.on("withdrawal:updated", onWithdrawalUpdated);
    socket.on("notification:new", onWithdrawalUpdated);
    return () => {
      socket.off("withdrawal:updated", onWithdrawalUpdated);
      socket.off("notification:new", onWithdrawalUpdated);
    };
  }, [socket, user?._id]);

  const loadLatestWithdrawal = async () => {
    try {
      const res = await api.get("/withdrawals/me?limit=1");
      const items = res.data?.withdrawals || [];
      setLatestWithdrawal(items[0] || null);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const loadPayoutMethod = async () => {
      try {
        const res = await api.get("/users/me/payout-method");
        const pm = res.data?.payoutMethod || { provider: "", gcashNumber: "", gcashName: "" };
        setPayoutMethod(pm);
        setGcashNumber(pm.gcashNumber || "");
        setGcashName(pm.gcashName || "");
      } catch {
        // ignore
      }
    };
    if (user?._id) {
      loadPayoutMethod();
      loadLatestWithdrawal();
    }
  }, [user?._id]);

  const fetchDashboard = async () => {
    try {
      const res = await api.get("/earnings/dashboard");
      setDashboard(res.data.dashboard);
      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch earnings dashboard:", err);
      setLoading(false);
    }
  };

  const fetchViewsStats = async (range = viewsRange) => {
    try {
      const res = await api.get(`/earnings/views-stats?range=${encodeURIComponent(range)}`);
      setViewsStats({
        totalViews: res.data.totalViews || 0,
        totalAllTime: res.data.totalAllTime || 0,
        series: res.data.series || [],
      });
    } catch (err) {
      console.error("Failed to fetch views stats:", err);
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;
  if (!dashboard) return <div className="text-center py-20 text-txt-gray">Loading earnings data...</div>;

  const {
    // Summary balances
    totalFinalized,
    totalPending,
    totalAvailable,
    totalAllTime,
    readerRewardBalance = 0,
    availableRewards = [],

    // Realtime preview
    estimatedEarnings = 0,
    totalPostViews = 0,
    sponsoredViews = 0,
    estimatedRatePerView = 0,
    grossAdRevenue = 0,
    adPayPer100kViewsUsd = 1,
    creatorSharePercent = 60,
    platformSharePercent = 40,

    // Breakdown by status
    breakdown,

    // View statistics
    viewStats,

    // Pagination
    page,
    limit,
    total,
    totalPages,

    // Individual earnings records
    earnings,

    // Realtime daily history (views-based)
    dailyEarningsHistory = [],
    boostDeductionHistory = [],
    estimatedEarningsGross = 0,
    earningsBoostSpent = 0,

    // Withdrawals
    withdrawalHistory = [],
    availableAfterWithdrawals,
    completedWithdrawn = 0,
    pendingWithdrawn = 0,
  } = dashboard;

  const formatUsd = (v) => {
    const n = Number(v) || 0;
    if (n === 0) return "$0.00";
    if (n > 0 && n < 0.01) return `$${n.toFixed(8).replace(/0+$/, "").replace(/\.$/, ".00")}`;
    return `$${n.toFixed(2)}`;
  };

  const availableForWithdrawal = Math.max(0, Math.round(Number(availableAfterWithdrawals ?? (Number(estimatedEarnings || 0) + Number(readerRewardBalance || 0))) * 100) / 100);
  const canRequestWithdrawal = availableForWithdrawal > 0;
  const hasSavedGcash = payoutMethod?.provider === "gcash" && !!payoutMethod?.gcashNumber && !!payoutMethod?.gcashName;
  const pendingWithdrawal = latestWithdrawal?.status === "pending" ? latestWithdrawal : null;

  const openWithdrawModal = () => {
    setPayoutError("");
    setPayoutSavedMsg("");
    setGcashNumber(payoutMethod.gcashNumber || "");
    setGcashName(payoutMethod.gcashName || "");
    setWithdrawStep("method");
    setWithdrawModalOpen(true);
  };

  const saveGcash = async () => {
    const number = String(gcashNumber || "").trim();
    const name = String(gcashName || "").trim();
    if (!/^09\d{9}$/.test(number)) {
      setPayoutError("GCash number must be 11 digits and start with 09 (example: 09*********).");
      return;
    }
    if (!name || name.length < 2) {
      setPayoutError("GCash account name is required.");
      return;
    }
    setPayoutSaving(true);
    setPayoutError("");
    try {
      const res = await api.put("/users/me/payout-method", {
        provider: "gcash",
        gcashNumber: number,
        gcashName: name,
      });
      const pm = res.data?.payoutMethod || { provider: "gcash", gcashNumber: number, gcashName: name };
      setPayoutMethod(pm);
      setPayoutSavedMsg(res.data?.message || "GCash details saved.");
      setWithdrawStep("confirm");
    } catch (err) {
      setPayoutError(err.response?.data?.message || "Could not save GCash details.");
    } finally {
      setPayoutSaving(false);
    }
  };

  const submitWithdrawalRequest = async () => {
    if (!hasSavedGcash) { setWithdrawStep("gcash"); return; }
    if (!canRequestWithdrawal) {
      setPayoutError("No withdrawable balance available yet.");
      return;
    }
    if (pendingWithdrawal) {
      setPayoutError("You already have a pending withdrawal request.");
      return;
    }
    setWithdrawSubmitting(true);
    setPayoutError("");
    try {
      const res = await api.post("/withdrawals/request", {
        amount: Number(availableForWithdrawal.toFixed(2)),
        currency: "USD",
        payoutDetails: {
          provider: "gcash",
          accountNumber: payoutMethod.gcashNumber,
          accountName: payoutMethod.gcashName,
        },
      });
      const wr = res.data?.withdrawalRequest || null;
      if (wr) setLatestWithdrawal(wr);
      else setLatestWithdrawal({ status: "pending", amount: availableForWithdrawal, payoutDetails: { provider: "gcash", accountNumber: payoutMethod.gcashNumber, accountName: payoutMethod.gcashName }, createdAt: new Date().toISOString() });
      setWithdrawStep("success");
    } catch (err) {
      setPayoutError(err.response?.data?.message || "Could not submit withdrawal request.");
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Creator Earnings</h2>

      {/* Summary Stats */}
      <div className="txt-card p-6 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <div className="text-2xl font-semibold text-txt-black">{formatUsd(estimatedEarnings)}</div>
            <div className="text-sm text-txt-gray">Estimated earnings</div>
          </div>
          <div>
            <div className="text-2xl font-semibold text-txt-black">{formatUsd(availableForWithdrawal)}</div>
            <div className="text-sm text-txt-gray">Pending balance</div>
          </div>
        </div>

        <div className="mt-2 text-xs text-txt-gray">
          {totalPostViews} views
        </div>

        <div className="mt-4 space-y-2">
          <div className="p-3 rounded-lg border border-txt-light bg-white text-sm flex items-center justify-between gap-3">
            <div className="font-medium text-txt-black">
              Available for withdrawal: ${availableForWithdrawal.toFixed(2)}
            </div>
            <button
              type="button"
              className="txt-btn-primary px-4 py-2 text-sm whitespace-nowrap"
              onClick={openWithdrawModal}
            >
              Request Withdrawal
            </button>
          </div>
        </div>
      </div>

      {/* Withdrawal History */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Withdrawal History
        </h3>
        {(!withdrawalHistory || withdrawalHistory.length === 0) ? (
          <div className="text-sm text-txt-gray">No withdrawal requests yet.</div>
        ) : (
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {withdrawalHistory.map((w) => {
              const isSuccess = w.status === "completed";
              const isRejected = w.status === "failed" || w.status === "cancelled";
              const isPending = w.status === "pending" || w.status === "processing";
              const label = isSuccess ? "Successful" : isRejected ? "Rejected" : "Pending";
              const badge = isSuccess
                ? "text-green-700"
                : isRejected
                  ? "text-red-600"
                  : "text-amber-700";
              return (
                <div key={w._id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-txt-light bg-white">
                  <div className="min-w-0">
                    <div className="font-medium text-txt-black">${Number(w.amount || 0).toFixed(2)}</div>
                    <div className="text-xs text-txt-gray">{w.createdAt ? new Date(w.createdAt).toLocaleString() : "—"}</div>
                  </div>
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${badge}`}>{label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reader Rewards */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Reader Rewards
        </h3>
        <div className="flex items-center justify-between mb-3">
          <span className="text-txt-gray text-sm">Reward balance (withdrawable)</span>
          <span className="font-semibold text-txt-black">${Number(readerRewardBalance || 0).toFixed(2)}</span>
        </div>
        {availableRewards && availableRewards.length > 0 ? (
          <div className="space-y-2">
            {availableRewards.map((r) => (
              <div key={r._id} className="p-3 rounded-lg border border-txt-light bg-white flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-txt-black">Reward available</div>
                  <div className="text-xs text-txt-gray">{r.status}</div>
                </div>
                <div className="font-semibold text-txt-black">${Number(r.amount || 0).toFixed(2)} USD</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-txt-gray">No available rewards yet.</div>
        )}
      </div>

      {/* View Statistics */}
      <div className="txt-card p-6 mb-8">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider">
            View Activity
          </h3>
          <div className="flex items-center gap-1">
            {[
              { key: "today", label: "Today" },
              { key: "7d", label: "Last 7 days" },
              { key: "month", label: "Month" },
              { key: "year", label: "Year" },
            ].map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setViewsRange(r.key)}
                className={`px-2 py-1 text-[11px] rounded border ${viewsRange === r.key ? "bg-txt-black text-txt-white border-txt-black" : "bg-white text-txt-gray border-txt-light"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div>
            <div className="text-2xl font-bold text-txt-black">
              {totalPostViews || 0}
            </div>
            <div className="text-sm text-txt-gray">Total views</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-txt-black">{viewsStats.totalViews || 0}</div>
            <div className="text-sm text-txt-gray">
              {viewsRange === "today" ? "Today" : viewsRange === "month" ? "This month" : viewsRange === "year" ? "This year" : "Last 7 days"}
            </div>
          </div>
        </div>

        <div className="flex items-end gap-1 h-36 overflow-x-auto">
          {(viewsStats.series || []).map((d, idx) => {
            const max = Math.max(1, ...(viewsStats.series || []).map((x) => x.views || 0));
            const h = Math.round(((d.views || 0) / max) * 100);
            const dense = (viewsStats.series || []).length > 12;
            const showLabel = !dense || idx % Math.ceil((viewsStats.series || []).length / 12) === 0;
            return (
              <div key={`${d.date}-${idx}`} className="flex-1 flex flex-col items-center gap-1 min-w-[10px]">
                {!dense && <div className="text-[10px] text-txt-gray">{d.views || 0}</div>}
                <div className="w-full bg-txt-light rounded-t-md flex items-end" style={{ height: "96px" }}>
                  <div
                    className="w-full bg-brand-primary/80 rounded-t-md"
                    style={{ height: `${Math.max((d.views || 0) > 0 ? 6 : 2, h)}%` }}
                    title={`${d.date}: ${d.views || 0} views`}
                  />
                </div>
                <div className="text-[9px] text-txt-gray truncate w-full text-center">{showLabel ? String(d.date) : ""}</div>
              </div>
            );
          })}
          {(!viewsStats.series || viewsStats.series.length === 0) && (
            <div className="text-sm text-txt-gray">No views data yet.</div>
          )}
        </div>
      </div>

      {/* Earnings History List */}
      <div className="txt-card p-6">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Earnings History
        </h3>
        <p className="text-xs text-txt-gray mb-3">Daily estimated earnings from your post views (updates in realtime).</p>

        <div className="mb-4 p-3 rounded-lg border border-txt-light bg-white text-sm space-y-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-txt-gray">Gross (from views)</span>
            <span className="font-medium text-txt-black">{formatUsd(estimatedEarningsGross)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-txt-gray">Boost deductions (from earnings)</span>
            <span className="font-medium text-txt-black">-{formatUsd(earningsBoostSpent)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-txt-light pt-1">
            <span className="text-txt-black font-medium">Net estimated earnings</span>
            <span className="font-semibold text-txt-black">{formatUsd(estimatedEarnings)}</span>
          </div>
        </div>

        {dailyEarningsHistory.length === 0 && boostDeductionHistory.length === 0 && earnings.length === 0 ? (
          <div className="txt-empty-state">
            <div className="txt-empty-icon">
              <svg
                className="w-8 h-8 text-txt-gray"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M0 0h24v24H0V0z" fill="none" />
                <path d="M18 6L6 18m0-4 4 4M6 6l12 8-4 4-6-3-6 3Z" />
              </svg>
            </div>
            <div>
              <div className="text-lg font-medium text-txt-black mb-1">
                No earnings yet
              </div>
              <div className="text-sm text-txt-gray">
                Earnings are calculated from qualified ad views and will appear here
                once your posts generate revenue. No follower requirement for
                monetization.
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-72 overflow-y-auto">
            {dailyEarningsHistory.map((row, idx) => (
              <div
                key={`day-${row.date}-${row.postId}-${idx}`}
                className="txt-card p-3 flex justify-between items-start rounded-sm transition"
                style={{ background: "rgba(59, 130, 246, 0.08)" }}
              >
                <div className="flex-1 min-w-0 pr-3">
                  <p className="font-medium text-txt-black truncate">
                    {row.postContent?.slice(0, 40) || "Post"}
                  </p>
                  <p className="text-xs text-txt-gray mt-1">
                    {row.date} · {row.views || 0} view{(row.views || 0) === 1 ? "" : "s"} · Post ID: {String(row.postId).slice(-6)}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold text-txt-black">+{formatUsd(row.estimatedEarnings || 0)}</p>
                  <p className="text-[11px] text-txt-gray">estimated</p>
                </div>
              </div>
            ))}

            {boostDeductionHistory.map((row, idx) => {
              const isRefund = row.type === "boost_refund";
              return (
                <div
                  key={`deduct-${row.date}-${row.reference}-${idx}`}
                  className="txt-card p-3 flex justify-between items-start rounded-sm transition"
                  style={{ background: isRefund ? "rgba(34, 197, 94, 0.10)" : "rgba(239, 68, 68, 0.08)" }}
                >
                  <div className="flex-1 min-w-0 pr-3">
                    <p className="font-medium text-txt-black truncate">
                      {isRefund ? "Boost refund (earnings)" : "Boost payment (from earnings)"}
                    </p>
                    <p className="text-xs text-txt-gray mt-1">
                      {row.date} · {row.description || "Boost deduction"}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-lg font-bold ${isRefund ? "text-txt-black" : "text-txt-black"}`}>
                      {isRefund ? "+" : "-"}{formatUsd(row.amount || 0)}
                    </p>
                    <p className="text-[11px] text-txt-gray">{isRefund ? "refund" : "deducted"}</p>
                  </div>
                </div>
              );
            })}

            {dailyEarningsHistory.length === 0 && boostDeductionHistory.length === 0 && earnings.map((e) => (
              <div
                key={e._id}
                className="txt-card p-3 flex justify-between items-start rounded-sm transition"
                style={{
                  background: e.status === "pending"
                    ? "rgba(251, 191, 36, 0.15)"
                    : e.status === "finalized"
                    ? "rgba(34, 197, 94, 0.15)"
                    : "rgba(107, 114, 128, 0.15)",
                }}
              >
                <div className="flex-1">
                  <p className="font-medium text-txt-black">
                    {e.post?.content?.slice(0, 30) || "—"}
                  </p>
                  <p className="text-xs text-txt-gray">
                    {new Date(e.createdAt).toLocaleDateString()} · {e.qualifiedViews || 0} views
                  </p>
                </div>
                <span
                  className={`txt-badge txt-badge-status ${
                    e.status === "pending"
                      ? "txt-badge-warning"
                      : e.status === "finalized"
                      ? "txt-badge-success"
                      : "txt-badge-default"
                  }`}
                >
                  {e.status}
                </span>
                <p className="text-lg font-bold text-txt-black">
                  ${(e.amount || 0).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Pagination controls (simplified) */}
        {dailyEarningsHistory.length === 0 && totalPages > 1 && (
          <div className="mt-4 flex gap-2">
            <button
              className="txt-btn txt-btn-outline txt-btn-sm px-3"
              disabled={page <= 1}
              onClick={() => fetchDashboard(page - 1)}
            >
              Prev
            </button>
            <button
              className="txt-btn txt-btn-outline txt-btn-sm px-3"
              disabled={page >= totalPages}
              onClick={() => fetchDashboard(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {withdrawModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setWithdrawModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Withdrawal"
        >
          <div
            className="bg-white w-full max-w-md rounded-xl border border-txt-light shadow-txt-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-txt-light flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-txt-black">
                  {withdrawStep === "success" ? "Withdrawal Request Submitted" : withdrawStep === "confirm" ? "Confirm Withdrawal" : "Request Withdrawal"}
                </h3>
                <p className="text-xs text-txt-gray mt-0.5">
                  {withdrawStep === "method" && "Step 1 of 3 · Choose method"}
                  {withdrawStep === "gcash" && "Step 2 of 3 · GCash details"}
                  {withdrawStep === "confirm" && "Step 3 of 3 · Review & submit"}
                  {withdrawStep === "success" && "Pending admin review"}
                </p>
              </div>
              <button type="button" onClick={() => setWithdrawModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-txt-light text-txt-gray" aria-label="Close">×</button>
            </div>

            <div className="p-4 space-y-4">
              {withdrawStep === "method" && (
                <>
                  <p className="text-sm text-txt-gray">Choose where you want to receive your earnings.</p>

                  <button
                    type="button"
                    onClick={() => {
                      setPayoutError("");
                      if (hasSavedGcash) setWithdrawStep("confirm");
                      else setWithdrawStep("gcash");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-lg border border-txt-light hover:bg-txt-light/40 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center text-xs font-bold">G</div>
                      <div>
                        <div className="font-medium text-txt-black">GCash</div>
                        <div className="text-xs text-txt-gray">{hasSavedGcash ? `Saved: ${payoutMethod.gcashName} · ${payoutMethod.gcashNumber}` : "Set up your GCash account"}</div>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-txt-black">{hasSavedGcash ? "Continue" : "Set up"}</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    className="w-full flex items-center justify-between p-3 rounded-lg border border-txt-light bg-gray-50 text-left opacity-60 cursor-not-allowed"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center text-xs font-bold">B</div>
                      <div>
                        <div className="font-medium text-txt-black">Bank Transfer</div>
                        <div className="text-xs text-txt-gray">Coming soon</div>
                      </div>
                    </div>
                    <span className="text-xs text-txt-gray">Soon</span>
                  </button>

                  {hasSavedGcash && (
                    <div className="text-xs text-txt-gray">
                      <button type="button" className="underline text-txt-black" onClick={() => { setPayoutError(""); setGcashNumber(payoutMethod.gcashNumber || ""); setGcashName(payoutMethod.gcashName || ""); setWithdrawStep("gcash"); }}>
                        Edit GCash details
                      </button>
                    </div>
                  )}
                </>
              )}

              {withdrawStep === "gcash" && (
                <>
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 text-sm text-blue-800">
                    Enter your GCash details. Make sure the number and account name are correct — your earnings will be sent to this account.
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-txt-black mb-1">GCash Number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={gcashNumber}
                      onChange={(e) => setGcashNumber(e.target.value.replace(/\D/g, "").slice(0, 11))}
                      placeholder="09*********"
                      className="txt-input w-full"
                      maxLength={11}
                    />
                    <p className="text-xs text-txt-gray mt-1">11 digits, starts with 09.</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-txt-black mb-1">GCash Account Name</label>
                    <input
                      type="text"
                      value={gcashName}
                      onChange={(e) => setGcashName(e.target.value.slice(0, 80))}
                      placeholder="Full name on GCash"
                      className="txt-input w-full"
                      maxLength={80}
                    />
                  </div>

                  {payoutError && <div className="text-sm text-red-600">{payoutError}</div>}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button type="button" className="txt-btn txt-btn-outline px-4 py-2 text-sm" onClick={() => { setPayoutError(""); setWithdrawStep("method"); }}>Back</button>
                    <button type="button" className="txt-btn-primary px-4 py-2 text-sm" onClick={saveGcash} disabled={payoutSaving}>
                      {payoutSaving ? "Saving..." : "Save & Continue"}
                    </button>
                  </div>
                </>
              )}

              {withdrawStep === "confirm" && (
                <>
                  <div className="rounded-lg border border-txt-light bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-txt-gray">Amount</span>
                      <span className="font-semibold text-txt-black text-base">${availableForWithdrawal.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-txt-light pt-3 flex items-center justify-between text-sm">
                      <span className="text-txt-gray">Method</span>
                      <span className="font-medium text-txt-black">GCash</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-txt-gray">Account Name</span>
                      <span className="font-medium text-txt-black">{payoutMethod.gcashName}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-txt-gray">GCash Number</span>
                      <span className="font-medium text-txt-black">{payoutMethod.gcashNumber}</span>
                    </div>
                  </div>

                  <div className="text-xs text-txt-gray bg-txt-light/40 rounded-lg p-3">
                    By submitting, you confirm the GCash details are correct. Withdrawals are reviewed by admin before payout.
                  </div>

                  {pendingWithdrawal && (
                    <div className="text-sm text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-3">
                      You already have a pending withdrawal request.
                    </div>
                  )}

                  {payoutError && <div className="text-sm text-red-600">{payoutError}</div>}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button type="button" className="txt-btn txt-btn-outline px-4 py-2 text-sm" onClick={() => { setPayoutError(""); setWithdrawStep("method"); }}>Back</button>
                    <button
                      type="button"
                      className="txt-btn-primary px-4 py-2 text-sm"
                      onClick={submitWithdrawalRequest}
                      disabled={withdrawSubmitting || !canRequestWithdrawal || !!pendingWithdrawal}
                    >
                      {withdrawSubmitting ? "Submitting..." : "Submit Request"}
                    </button>
                  </div>
                </>
              )}

              {withdrawStep === "success" && (
                <>
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-green-50 border border-green-100">
                    <div className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">✓</div>
                    <div>
                      <div className="text-sm font-medium text-green-800">Withdrawal request submitted</div>
                      <div className="text-xs text-green-700">Pending admin review and processing.</div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-txt-light bg-white p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between"><span className="text-txt-gray">Status</span><span className="font-medium text-amber-700">Pending</span></div>
                    <div className="flex items-center justify-between"><span className="text-txt-gray">Amount</span><span className="font-medium text-txt-black">${Number(latestWithdrawal?.amount ?? availableForWithdrawal).toFixed(2)}</span></div>
                    <div className="flex items-center justify-between"><span className="text-txt-gray">Method</span><span className="font-medium text-txt-black">GCash</span></div>
                    <div className="flex items-center justify-between"><span className="text-txt-gray">Account Name</span><span className="font-medium text-txt-black">{payoutMethod.gcashName}</span></div>
                    <div className="flex items-center justify-between"><span className="text-txt-gray">GCash Number</span><span className="font-medium text-txt-black">{payoutMethod.gcashNumber}</span></div>
                  </div>

                  <p className="text-xs text-txt-gray">Make sure your GCash details are correct. Your earnings will be sent to this account after admin review.</p>

                  <div className="flex justify-end">
                    <button type="button" className="txt-btn-primary px-4 py-2 text-sm" onClick={() => { setWithdrawModalOpen(false); fetchDashboard(); loadLatestWithdrawal(); }}>Done</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EarningsPage;