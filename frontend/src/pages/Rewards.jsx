import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const RewardsPage = () => {
  const { user } = useAuth();
  const [rewards, setRewards] = useState([]);
  const [mission, setMission] = useState(null);
  const [breakdown, setBreakdown] = useState({ likes: 0, comments: 0, reposts: 0, saves: 0 });
  const [poolStatus, setPoolStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    fetchData();
    const t = setInterval(fetchData, 10000);
    return () => clearInterval(t);
  }, [user]);

  const fetchData = async () => {
    try {
      const [rewardsRes, missionRes, poolRes, activitiesRes, bookmarksRes] = await Promise.all([
        api.get("/rewards/me"),
        api.get("/missions/me/progress"),
        api.get("/rewards/pool-status"),
        api.get("/missions/eligible-activities").catch(() => ({ data: {} })),
        api.get("/bookmarks/me").catch(() => ({ data: { bookmarks: [] } })),
      ]);
      setRewards(rewardsRes.data?.rewards || []);
      setMission(missionRes.data || null);
      setPoolStatus(poolRes.data?.poolStatus || null);
      const b = activitiesRes.data?.eligibleActivities?.activityBreakdown || {};
      const saves = (bookmarksRes.data?.bookmarks || []).length || 0;
      setBreakdown({
        likes: b.likes || 0,
        comments: b.comments || 0,
        reposts: b.reposts || 0,
        saves,
      });
    } catch (err) {
      console.error("Failed to fetch rewards data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async () => {
    setClaiming(true);
    setMessage("");
    try {
      const res = await api.post("/missions/claim-reward");
      setMessage(res.data?.message || "Reward claimed.");
      await fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to claim reward.");
    } finally {
      setClaiming(false);
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  const targetMax = mission?.targetMax || 100;
  const targetMin = mission?.targetMin || 100;
  const activitiesCount = mission?.activitiesCount || 0;
  const progress = Math.min(100, (activitiesCount / Math.max(1, targetMax)) * 100);
  const canClaim = !!mission?.completed && !mission?.rewardClaimed;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Reader Rewards</h2>

      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Daily Mission
        </h3>
        <div className="space-y-3">
          <div className="space-y-2 text-xs">
            {[
              { label: "Likes", value: breakdown.likes },
              { label: "Comments", value: breakdown.comments },
              { label: "Reposts", value: breakdown.reposts },
              { label: "Saves", value: breakdown.saves },
            ].map((item) => {
              const max = Math.max(1, breakdown.likes, breakdown.comments, breakdown.reposts, breakdown.saves, activitiesCount, 1);
              const pct = Math.min(100, (item.value / max) * 100);
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-txt-gray">{item.label}</span>
                    <span className="font-medium text-txt-black">{item.value}</span>
                  </div>
                  <div className="h-2 rounded-full bg-txt-light overflow-hidden">
                    <div className="h-full rounded-full bg-txt-black transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-txt-gray">Activities completed</span>
                <span className="font-medium text-txt-black">{activitiesCount}</span>
              </div>
              <div className="h-2 rounded-full bg-txt-light overflow-hidden">
                <div className="h-full rounded-full bg-txt-black transition-all duration-500" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>

          <p className="text-xs text-txt-gray">
            {mission?.completed
              ? (mission?.rewardClaimed ? "Mission completed and reward claimed." : "Mission completed - you can claim your reward.")
              : `Complete ${targetMin} activities to earn a reward.`}
          </p>
          {canClaim && (
            <button
              className="txt-btn txt-btn-primary txt-btn-sm"
              onClick={handleClaim}
              disabled={claiming}
            >
              {claiming ? "Claiming..." : "Claim Reward"}
            </button>
          )}
          {message && <p className="text-xs text-txt-gray">{message}</p>}
        </div>
      </div>

      <div className="txt-card p-6">
        {rewards.length === 0 ? (
          <div className="txt-empty-state">
            <div className="txt-empty-icon">
              <svg className="w-8 h-8 text-txt-gray" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2L3 14h9l-1 8 9-5L13 2Z" />
              </svg>
            </div>
            <div>
              <div className="text-lg font-medium text-txt-black mb-1">No rewards yet</div>
              <div className="text-sm text-txt-gray">Complete missions to earn rewards.</div>
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {rewards.map((r) => (
              <div key={r._id} className="flex items-center justify-between gap-3 border-b border-txt-light pb-2 last:border-b-0">
                <div>
                  <div className="font-medium text-txt-black text-sm">
                    {r.status === "paid" ? "Reward paid" : r.status === "available" ? "Reward available" : "Reward pending"}
                  </div>
                  <div className="text-xs text-txt-gray">{r.status}</div>
                </div>
                <p className="text-sm text-txt-black font-medium">{r.amount} {r.currency || "USD"}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {poolStatus && (
        <div className="mt-8 p-4 rounded-lg border border-txt-light bg-white text-sm">
          <h4 className="font-medium text-txt-black mb-2">Reward Pool Status</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="font-medium">Funded from</div>
              <div className="text-txt-gray">Boost revenue</div>
            </div>
            <div>
              <div className="font-medium">Total funded</div>
              <div className="text-txt-gray">${Number(poolStatus.totalFunded || 0).toFixed(2)}</div>
            </div>
            <div>
              <div className="font-medium">Utilization</div>
              <div className="text-txt-gray">{Number(poolStatus.utilizationPercent || 0).toFixed(1)}%</div>
            </div>
            <div>
              <div className="font-medium">Active missions</div>
              <div className="text-txt-gray">{poolStatus.activeMissionsToday ?? 0}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RewardsPage;
