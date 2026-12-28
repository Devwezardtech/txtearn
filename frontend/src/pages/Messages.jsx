import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

const fmtTime = (v) => {
  if (!v) return "";
  const d = new Date(v);
  const now = Date.now();
  const diff = Math.max(0, now - d.getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  return `${days}d`;
};

const fmtActive = (v) => {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.max(0, Date.now() - d.getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Active now";
  if (m < 60) return `Active ${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Active ${h}h ago`;
  const days = Math.floor(h / 24);
  return `Active ${days}d ago`;
};

const isUserOnline = (u) => {
  if (!u) return false;
  if (typeof u.isOnline === "boolean") return u.isOnline;
  const ts = u.lastActive || u.lastSeen;
  if (!ts) return false;
  const t = new Date(ts).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t < 2 * 60 * 1000; // consider active within 2 minutes
};

const MessagesPage = () => {
  const { user } = useAuth();
  const socket = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [activeUser, setActiveUser] = useState(null); // {_id, username, avatar}
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const bottomRef = useRef(null);

  const activeId = activeUser?._id ? String(activeUser._id) : null;
  const queryUserId = useMemo(() => new URLSearchParams(location.search).get("user"), [location.search]);

  const loadConversations = async () => {
    try {
      const res = await api.get("/messages/conversations");
      setConversations(res.data.conversations || []);
    } catch (e) {
      console.error("load conversations failed", e);
    } finally {
      setLoading(false);
    }
  };

  const openConversation = async (u) => {
    if (!u?._id) return;
    setActiveUser({ _id: u._id, username: u.username || "User", avatar: u.avatar || "" });
    setThreadLoading(true);
    try {
      const res = await api.get(`/messages/with/${u._id}`);
      setActiveUser(res.data.user || u);
      setMessages(res.data.messages || []);
      // mark read locally
      setConversations((prev) => prev.map((c) => String(c.user?._id) === String(u._id) ? { ...c, unreadCount: 0 } : c));
    } catch (e) {
      console.error("load thread failed", e);
      setMessages([]);
    } finally {
      setThreadLoading(false);
    }
  };

  useEffect(() => { loadConversations(); }, []);

  // open from query param (/messages?user=...)
  useEffect(() => {
    if (!queryUserId) return;
    if (activeId === String(queryUserId)) return;
    openConversation({ _id: queryUserId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryUserId]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (payload) => {
      const msg = payload?.message;
      if (!msg) return;
      const myId = String(user?._id || "");
      const otherId = String(msg.from) === myId ? String(msg.to) : String(msg.from);

      // Update thread if open
      if (activeId && otherId === activeId) {
        setMessages((prev) => (prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]));
        // If incoming while open, mark read by refetching lightweightly
        if (String(msg.to) === myId) {
          api.get(`/messages/with/${otherId}`).catch(() => {});
        }
      }

      // Update conversation list preview
      setConversations((prev) => {
        const idx = prev.findIndex((c) => String(c.user?._id) === otherId);
        const base = idx >= 0 ? prev[idx] : { user: { _id: otherId, username: payload?.fromUser?.username || "User", avatar: "" }, unreadCount: 0 };
        const unreadCount = (activeId === otherId || String(msg.from) === myId) ? 0 : Number(base.unreadCount || 0) + 1;
        const updated = { ...base, user: base.user || { _id: otherId }, lastMessage: msg.content, lastMessageAt: msg.createdAt, unreadCount };
        const next = idx >= 0 ? prev.filter((_, i) => i !== idx) : prev;
        return [updated, ...next].sort((a,b) => new Date(b.lastMessageAt||0) - new Date(a.lastMessageAt||0));
      });
    };

    const onRead = () => { /* optional: could update read receipts */ };
    socket.on("message:new", onNew);
    socket.on("messages:read", onRead);
    return () => {
      socket.off("message:new", onNew);
      socket.off("messages:read", onRead);
    };
  }, [socket, activeId, user?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeId]);

  const send = async (e) => {
    e?.preventDefault?.();
    const content = text.trim();
    if (!content || !activeId || sending) return;
    setSending(true);
    try {
      const res = await api.post("/messages", { to: activeId, content });
      const msg = res.data.message;
      if (msg) {
        setMessages((prev) => (prev.some((m) => String(m._id) === String(msg._id)) ? prev : [...prev, msg]));
        setConversations((prev) => {
          const rest = prev.filter((c) => String(c.user?._id) !== String(activeId));
          const existing = prev.find((c) => String(c.user?._id) === String(activeId));
          const item = { user: activeUser || existing?.user || { _id: activeId }, lastMessage: msg.content, lastMessageAt: msg.createdAt, unreadCount: 0 };
          return [item, ...rest];
        });
      }
      setText("");
    } catch (err) {
      console.error("send failed", err);
    } finally {
      setSending(false);
    }
  };

  const isOnlineNow = (u) => isUserOnline(u) || onlineUserIds.has(String(u?._id || ""));

  useEffect(() => {
    if (!socket) return;
    const onUpdate = ({ userId, isOnline } = {}) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (isOnline) next.add(String(userId));
        else next.delete(String(userId));
        return next;
      });
    };
    const onState = ({ onlineUserIds: ids } = {}) => {
      const arr = Array.isArray(ids) ? ids.map(String) : [];
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        arr.forEach((id) => next.add(id));
        return next;
      });
    };
    socket.on("presence:update", onUpdate);
    socket.on("presence:state", onState);
    return () => {
      socket.off("presence:update", onUpdate);
      socket.off("presence:state", onState);
    };
  }, [socket]);

  useEffect(() => {
    if (!socket) return;
    const request = () => {
      const ids = conversations.map((c) => c?.user?._id).filter(Boolean);
      if (activeUser?._id) ids.push(activeUser._id);
      if (ids.length > 0) socket.emit("presence:query", ids);
    };
    request();
    const t = setTimeout(request, 1000);
    socket.on("connect", request);
    return () => {
      clearTimeout(t);
      socket.off("connect", request);
    };
  }, [socket, conversations, activeUser?._id, user?._id]);

  return (
    <div className="max-w-5xl mx-auto px-4 pt-2 pb-0 md:py-6">

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <div className={`bg-white rounded-[var(--txt-radius)] p-3 md:col-span-1 ${activeUser ? "hidden md:block" : "block"} md:h-[calc(100dvh-8rem)]`}>
          <div className="text-sm font-semibold text-txt-black mb-3 px-1">Conversations</div>
          {loading ? (
            <div className="text-sm text-txt-gray p-3">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="text-sm text-txt-gray p-3">No messages yet.</div>
          ) : (
            <div className="max-h-[calc(100dvh-14rem)] md:max-h-[calc(100dvh-12rem)] overflow-y-auto">
              {conversations.map((conv) => {
                const u = conv.user || {};
                const selected = String(u._id) === String(activeId);
                return (
                  <button
                    key={String(u._id)}
                    type="button"
                    onClick={() => { navigate(`/messages?user=${u._id}`); openConversation(u); }}
                    className={`w-full text-left p-3 border-b border-txt-light transition ${selected ? "bg-txt-light" : "hover:bg-txt-light"}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <div className="txt-avatar txt-avatar-sm overflow-hidden">
                          {u.avatar ? <img src={u.avatar} alt={u.username || "User"} className="w-full h-full object-cover" /> : (u.username || "U").charAt(0)}
                        </div>
                        {isOnlineNow(u) && <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white" title="Active now" aria-label="Active now"></span>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="font-medium text-txt-black truncate">{u.username || "User"}</div>
                            {isOnlineNow(u) && <span className="w-2 h-2 rounded-full bg-green-500 shrink-0 md:hidden" aria-hidden="true"></span>}
                          </div>
                          <div className="text-[11px] text-txt-gray shrink-0">{fmtTime(conv.lastMessageAt)}</div>
                        </div>
                        <div className="text-xs text-txt-gray truncate">
                          {!isOnlineNow(u) && (u.lastActive || u.lastSeen) ? fmtActive(u.lastActive || u.lastSeen) : (conv.lastMessage || "")}
                        </div>
                      </div>
                      {Number(conv.unreadCount) > 0 && (
                        <span className="txt-badge txt-badge-primary ml-1">{conv.unreadCount}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className={`bg-white rounded-[var(--txt-radius)] p-0 md:col-span-2 flex-col h-[calc(100dvh-10rem)] md:h-[calc(100dvh-8rem)] ${activeUser ? "flex" : "hidden md:flex"}`}>
          {!activeUser ? (
            <div className="flex-1 flex items-center justify-center text-txt-gray p-6 text-sm">Select a conversation to start messaging.</div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-txt-light flex items-center gap-3 bg-white rounded-t-xl">
                <button
                  type="button"
                  onClick={() => { setActiveUser(null); setMessages([]); navigate("/messages"); }}
                  className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-txt-light text-txt-black"
                  aria-label="Back to conversations"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
                <div className="txt-avatar txt-avatar-sm overflow-hidden">
                  {activeUser.avatar ? <img src={activeUser.avatar} alt={activeUser.username || "User"} className="w-full h-full object-cover" /> : (activeUser.username || "U").charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-txt-black truncate">{activeUser.username || "User"}</div>
                    {isOnlineNow(activeUser) && <span className="w-2.5 h-2.5 rounded-full bg-green-500 shrink-0" title="Active now" aria-label="Active now"></span>}
                  </div>
                  {!isOnlineNow(activeUser) && (activeUser.lastActive || activeUser.lastSeen) && (
                    <div className="text-xs text-txt-gray">{fmtActive(activeUser.lastActive || activeUser.lastSeen)}</div>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60">
                {threadLoading ? (
                  <div className="text-sm text-txt-gray py-8 text-center">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="text-sm text-txt-gray py-10 text-center">No messages yet. Say hello.</div>
                ) : (
                  messages.map((m) => {
                    const mine = String(m.from) === String(user?._id);
                    return (
                      <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-sm ${mine ? "bg-txt-black text-txt-white rounded-br-md" : "bg-white text-txt-black rounded-bl-md"}`}>
                          <div className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</div>
                          <div className={`text-[10px] mt-2 ${mine ? "text-white/70 text-right" : "text-txt-gray"}`}>{fmtTime(m.createdAt)}</div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={send} className="p-4 sm:p-5 border-t border-txt-light flex items-center gap-3 bg-white rounded-b-xl">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="txt-input flex-1 min-w-0"
                  placeholder="Type a message..."
                  maxLength={2000}
                />
                <button type="submit" className="txt-btn-primary px-4 py-2 shrink-0" disabled={sending || !text.trim()}>
                  {sending ? "..." : "Send"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessagesPage;
