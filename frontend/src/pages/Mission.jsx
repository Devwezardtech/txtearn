import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const MissionPage = () => {
  const { user } = useAuth();
  const [mission, setMission] = useState(null);
  const [progress, setProgress] = useState(null);
  const [history, setHistory] = useState([]);
  const [eligibleActivities, setEligibleActivities] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      // Fetch current mission
      const missionRes = await api.get("/missions/me");
      setMission(missionRes.data.mission);

      // Fetch progress
      const progressRes = await api.get("/missions/me/progress");
      setProgress(progressRes.data);

      // Fetch reward history
      const historyRes = await api.get("/missions/history");
      setHistory(historyRes.data.rewards);

      // Fetch eligible activities
      const activitiesRes = await api.get("/missions/eligible-activities");
      setEligibleActivities(activitiesRes.data.eligibleActivities);

      setLoading(false);
    } catch (err) {
      console.error("Failed to fetch mission data:", err);
      setLoading(false);
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;
  if (!mission) return <div className="text-center py-20 text-txt-gray">Mission data not found.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Daily Mission</h2>

      {/* Mission overview */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
          Today's Activities
        </h3>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <div className="text-2xl font-bold text-brand-primary">
              {mission.activitiesCount}
            </div>
            <div className="text-txt-gray">Activities</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-teal-600">
              {mission.completed ? "✓" : ""}
            </div>
            <div className="text-txt-gray">
              {mission.completed ? "Completed" : "In Progress"}
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="text-xxs text-txt-gray mb-1">
            {mission.activitiesCount}/{mission.targetMax} activities
          </div>
          <div className="h-2 rounded-full bg-txt-light overflow-hidden">
            <div
              className={`h-full rounded-full bg-brand-primary transition-colors ${mission.completed ? "opacity-100" : ""}`}
              style={{ width: `${mission.activitiesCount / mission.targetMax} * 100}%` }}
            ></div>
          </div>
          <p className="text-xs text-txt-gray mt-1">
            {mission.completed
              ? "Mission completed — claim reward"
              : ` ${mission.activitiesCount} of ${mission.targetMin} activities completed`}
          </p>
        </div>
      </div>

      {/* Activity types eligible */}
      {eligibleActivities && (
        <div className="txt-card p-6 mb-8">
          <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
            Eligible Activities
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <div
              className="txt-card p-3 text-center"
              style={{ background: "rgba(16, 185, 129, 0.1)" }}
            >
              <span className="text-2xl text-brand-primary">👍</span>
              <div className="text-txt-black text-sm font-medium">Like</div>
            </div>
            <div
              className="txt-card p-3 text-center"
              style={{ background: "rgba(59, 130, 246, 0.1)" }}
            >
              <span className="text-2xl text-brand-primary">💬</span>
              <div className="text-txt-black text-sm font-medium">Comment</div>
            </div>
            <div
              className="txt-card p-3 text-center"
              style={{ background: "rgba(236, 72, 153, 0.1)" }}
            >
              <span className="text-2xl text-brand-primary">🔄</span>
              <div className="text-txt-black text-sm font-medium">Repost</div>
            </div>
          </div>
          <p className="text-txt-gray text-sm mt-3">
            Complete {mission.targetMin} activities to earn reward.
          </p>
        </div>
      )}

      {/* Reward history */}
      {history.length > 0 || (!mission.rewardClaimed && mission.activitiesCount < mission.targetMin) && (
        <div className="txt-card p-6">
          <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">
            Reward History
          </h3>
          {history.length === 0 && !mission.rewardClaimed && mission.activitiesCount > 0 && (
            <div className="txt-empty-state">
              <div className="txt-empty-icon">
                <svg
                  className="w-8 h-8 text-txt-gray"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M0 0h24v24H0V0z" fill="none" />
                  <path d="M13 2L3 14h9l-1 8 9-5L13 2Z" />
                </svg>
              </div>
              <div>
                <div className="text-lg font-medium text-txt-black mb-1">
                  No rewards yet
                </div>
                <div className="text-sm text-txt-gray">
                  Complete {mission.targetMin} activities to start earning rewards.
                </div>
              </div>
            </div>
          )}
          {history.map((h) => (
            <div key={h._id} className="flex items-center justify-between p-2 rounded-sm mb-2" style={{ background: h.status === "paid" ? "rgba(34, 197, 94, 0.15)" : "rgba(251, 191, 36, 0.15)" }}>
              <span className="font-medium text-txt-black">
                {h.activityType || h.activity || "Activity"}
              </span>
              <span className="text-txt-gray text-sm">
                {h.amount} {h.currency}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Claim reward CTA */}
      {mission && mission.completed && !mission.rewardClaimed && (
        <div className="mt-8 p-4 rounded-lg border-txt-light bg-white text-sm">
          <h4 className="font-medium text-txt-black mb-2">
            Reward Ready
          </h4>
          <p className="text-txt-gray mb-3">
            You've completed {mission.activitiesCount} of {mission.targetMin} activities.
            Your reward is pending finalization.
          </p>
          <button
            className="txt-btn txt-btn-primary txt-btn-full w-full"
            onClick={() => window.alert("Reward claiming would be initiated here")}
            disabled={mission.rewardClaimed}
          >
            Claim Reward
          </button>
        </div>
      )}
    </div>
  );
};

export default MissionPage;