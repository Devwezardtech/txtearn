import { createContext, useContext, useState, useEffect } from "react";
import api from "../services/api";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const importSocketIO = async () => {
      const { io } = await import("socket.io-client");
      const s = io("/");
      setSocket(s);
      return () => {
        s.disconnect();
      };
    };
    importSocketIO();
  }, []);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
};

export default SocketContext;
