import { useEffect, useState } from "react";
import api from "../services/api";

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/notifications/me")
      .then((res) => setNotifications(res.data.notifications || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Notifications</h2>
      {notifications.length === 0 ? (
        <div className="text-center text-txt-gray py-12">No notifications yet.</div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div key={n._id} className="card p-4">
              <div className="font-medium text-txt-black">{n.title}</div>
              <div className="text-sm text-txt-dark mb-2">{n.message}</div>
              <div className="text-xs text-txt-gray">{new Date(n.createdAt).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
