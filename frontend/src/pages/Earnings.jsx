import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const EarningsPage = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewsRange, setViewsRange] = useState("7d");
  const [viewsStats, setViewsStats] = useState({ totalViews: 0, totalAllTime: 0, series: [] });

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
  } = dashboard;

  const formatUsd = (v) => {
    const n = Number(v) || 0;
    if (n === 0) return "$0.00";
    if (n > 0 && n < 0.01) return `$${n.toFixed(8).replace(/0+$/, "").replace(/\.$/, ".00")}`;
    return `$${n.toFixed(2)}`;
  };

  // Calculate minimum payout threshold
  const minimumPayout = 10.00; // $1 minimum withdrawal

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Creator Earnings</h2>

      {/* Summary Stats */}
      <div className="txt-card p-6 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div>
            <div className="text-2xl font-semibold text-txt-black">{formatUsd(estimatedEarnings)}</div>
            <div className="text-sm text-txt-gray">Estimated earnings</div>
          </div>
          <div>
            <div className="text-2xl font-semibold text-txt-black">${Number(totalPending || 0).toFixed(2)}</div>
            <div className="text-sm text-txt-gray">Pending balance</div>
          </div>
          <div>
            <div className="text-2xl font-semibold text-txt-black">${Number(totalFinalized || 0).toFixed(2)}</div>
            <div className="text-sm text-txt-gray">Finalized earnings</div>
          </div>
        </div>

        <div className="mt-2 text-xs text-txt-gray">
          {totalPostViews} views
        </div>

        <div className="mt-4 space-y-2">
          {(Number(totalPending || 0) > 0 || Number(readerRewardBalance || 0) > 0) && (
            <div className="p-3 rounded-lg border border-txt-light bg-white text-sm flex items-center justify-between gap-3">
              <div className="font-medium text-txt-black">
                Available for withdrawal: ${(Number(totalPending || 0) + Number(readerRewardBalance || 0)).toFixed(2)}
              </div>
              <button type="button" className="txt-btn-primary px-4 py-2 text-sm whitespace-nowrap">
                Request Withdrawal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Breakdown by Status */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Earnings Breakdown
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {/* Pending */}
          <div>
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-txt-black">Pending</span>
              <span className="text-txt-black font-semibold">${Number(totalPending || 0).toFixed(2)}</span>
            </div>
            <div className="text-xs text-txt-gray">
              {earnings && earnings.some((e) => e.status === "pending")
                ? `${earnings.filter((e) => e.status === "pending").length} earnings records`
                : "No pending earnings"}
            </div>
          </div>

          {/* Finalized */}
          <div>
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-txt-black">Finalized</span>
              <span className="text-txt-black font-semibold">${Number(totalFinalized || 0).toFixed(2)}</span>
            </div>
            <div className="text-xs text-txt-gray">
              {earnings && earnings.some((e) => e.status === "finalized")
                ? `${earnings.filter((e) => e.status === "finalized").length} earnings records`
                : "No finalized earnings"}
            </div>
          </div>
        </div>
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
    </div>
  );
};

export default EarningsPage;