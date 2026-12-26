import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useSocket } from "../context/SocketContext";

const getNotificationTarget = (n) => {
  const data = n?.data || {};
  if (n.type === "follow" && data.followerId) return `/profile/${data.followerId}`;
  if (data.postId) return `/post/${data.postId}`;
  return null;
};

const NotificationIcon = ({ n }) => {
  const t = String(n?.type || "").toLowerCase();
  const title = String(n?.title || "").toLowerCase();
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (t.includes("follow") || title.includes("follower")) {
    return (<svg {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>);
  }
  if (t.includes("comment") || title.includes("comment")) {
    return (<svg {...common}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>);
  }
  if (t.includes("like") || title.includes("like")) {
    return (<svg {...common}><path d="M20.8 8.6a4.5 4.5 0 0 0-7.8-3L12 6.6l-1-1a4.5 4.5 0 0 0-7.8 3c0 1.4.6 2.7 1.5 3.6L12 19l7.3-6.8c.9-.9 1.5-2.2 1.5-3.6z"/></svg>);
  }
  if (t.includes("repost") || title.includes("repost")) {
    return (<svg {...common}><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>);
  }
  if (t.includes("save") || title.includes("saved")) {
    return (<svg {...common}><path d="M19 21 12 16 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>);
  }
  if (t.includes("restore") || title.includes("restored")) {
    return (<svg {...common}><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-5"/></svg>);
  }
  if (t.includes("suspend") || title.includes("suspended")) {
    return (<svg {...common}><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>);
  }
  return (<svg {...common}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>);
};

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const socket = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/notifications/me")
      .then((res) => setNotifications(res.data.notifications || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (notification) => {
      setNotifications((prev) => [notification, ...prev.filter((n) => n._id !== notification._id)]);
    };
    socket.on("notification:new", onNew);
    return () => socket.off("notification:new", onNew);
  }, [socket]);

  const handleClick = async (n) => {
    const target = getNotificationTarget(n);
    if (!n.isRead) {
      try {
        await api.put(`/notifications/${n._id}/read`);
        setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      } catch {
        // ignore
      }
    }
    if (target) navigate(target);
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 pt-2 pb-0 md:py-6">
      <h2 className="text-sm font-semibold text-txt-black mb-3">Notifications</h2>
      {notifications.length === 0 ? (
        <div className="text-center text-txt-gray py-12 text-sm">No notifications yet.</div>
      ) : (
        <div>
          {notifications.map((n) => {
            const target = getNotificationTarget(n);
            return (
              <button
                key={n._id}
                type="button"
                onClick={() => handleClick(n)}
                className={`bg-white py-3 w-full text-left transition hover:bg-txt-light border-b ${n.isRead ? "border-txt-light" : "border-brand-accent bg-brand-accent/5"} ${target ? "cursor-pointer" : "cursor-default"}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full border border-txt-light bg-white flex items-center justify-center shrink-0 text-txt-gray" aria-hidden="true">
                    <NotificationIcon n={n} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-medium text-txt-black">{n.title}</div>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-brand-accent shrink-0" aria-label="Unread"></span>}
                    </div>
                    <div className="text-xs text-txt-gray mt-0.5 leading-relaxed">{n.message}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
