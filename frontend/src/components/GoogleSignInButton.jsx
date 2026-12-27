import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

const loadGoogleScript = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google script")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
};

const GoogleSignInButton = ({ text = "continue_with" }) => {
  const btnRef = useRef(null);
  const { loadUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      if (!clientId || !btnRef.current) return;
      try {
        await loadGoogleScript();
        if (cancelled || !window.google?.accounts?.id || !btnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            try {
              setError("");
              await api.post("/auth/google", { credential: response.credential });
              await loadUser();
              navigate("/");
            } catch (err) {
              setError(err?.response?.data?.message || "Google sign-in failed.");
            }
          },
        });
        btnRef.current.innerHTML = "";
        const containerWidth = btnRef.current.parentElement?.clientWidth || btnRef.current.clientWidth || 360;
        const width = Math.max(240, Math.min(360, Math.floor(containerWidth)));
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          width,
        });
      } catch (e) {
        if (!cancelled) setError("Google sign-in is unavailable.");
      }
    };
    init();
    return () => { cancelled = true; };
  }, [clientId, loadUser, navigate, text]);

  if (!clientId) {
    return <div className="text-xs text-txt-gray text-center">Google sign-in is not configured.</div>;
  }

  return (
    <div className="space-y-2">
      <div ref={btnRef} className="w-full max-w-full overflow-hidden flex justify-center" />
      {error && <div className="text-sm text-red-600 text-center">{error}</div>}
    </div>
  );
};

export default GoogleSignInButton;
