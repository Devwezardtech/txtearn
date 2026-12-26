import { createContext, useContext, useState, useEffect } from "react";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);
const PresenceContext = createContext(new Set());

const apiBase = import.meta.env.VITE_API_URL || "";
const derivedOrigin = /^https?:\/\//i.test(apiBase) ? new URL(apiBase).origin : "";
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_ORIGIN || derivedOrigin || "/";

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const { user } = useAuth();

  useEffect(() => {
    let s;
    let cancelled = false;
    const connect = async () => {
      const { io } = await import("socket.io-client");
      if (cancelled) return;
      s = io(SOCKET_URL, {
        withCredentials: true,
        // Prefer polling first for environments where websocket proxying is unavailable (e.g. Vercel rewrites).
        transports: ["polling", "websocket"],
      });
      setSocket(s);
    };
    connect();
    return () => {
      cancelled = true;
      if (s) s.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!socket || !user?._id) return;
    const join = () => socket.emit("joinRoom", `user:${user._id}`);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit("leaveRoom", `user:${user._id}`);
    };
  }, [socket, user?._id]);

  useEffect(() => {
    if (!socket) return;
    const onUpdate = ({ userId, isOnline } = {}) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        const id = String(userId);
        if (isOnline) next.add(id);
        else next.delete(id);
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

  return (
    <SocketContext.Provider value={socket}>
      <PresenceContext.Provider value={onlineUserIds}>
        {children}
      </PresenceContext.Provider>
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
export const usePresence = () => useContext(PresenceContext);

export default SocketContext;
