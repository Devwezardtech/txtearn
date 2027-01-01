import { Routes, Route, Navigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import BottomNav from "./components/BottomNav";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import NotificationsPage from "./pages/Notifications";
import PostDetail from "./pages/PostDetail";
import Explore from "./pages/Explore";
import Messages from "./pages/Messages";
import Bookmarks from "./pages/Bookmarks";
import Earnings from "./pages/Earnings";
import Rewards from "./pages/Rewards";
import Boost from "./pages/Boost";
import Settings from "./pages/Settings";
import EditProfile from "./pages/EditProfile";
import AdminDashboard from "./pages/Admin";
import {
  AboutPage,
  PrivacyPolicyPage,
  TermsPage,
  CommunityGuidelinesPage,
  ContactPage,
  CookiePolicyPage,
} from "./pages/InfoPages";
import { useEffect, useState } from "react";
import api from "./services/api";

const Protected = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-txt-gray">
        Loading...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const SuspensionBanner = () => {
  const { user, loadUser } = useAuth();
  const [msg, setMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  if (!user || user.isActive !== false || user.isDeactivated) return null;

  const pending = user.suspensionAppealStatus === "pending";
  const submitAppeal = async () => {
    setSubmitting(true);
    setMsg("");
    try {
      const res = await api.post("/users/me/appeal", { message: "Please review my account suspension." });
      setMsg(res.data?.message || "Appeal submitted. Waiting for review.");
      await loadUser();
    } catch (err) {
      setMsg(err.response?.data?.message || "Failed to submit appeal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-4 mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <div className="font-semibold">Your account is suspended.</div>
      <div className="mt-1 text-red-700">
        You can still access your account, but your posts are hidden from the feed until an admin restores your account.
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {pending ? (
          <span className="inline-flex rounded-md bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800">
            Appeal status: Waiting for admin review
          </span>
        ) : (
          <button
            onClick={submitAppeal}
            disabled={submitting}
            className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Appeal Suspension"}
          </button>
        )}
        {msg && <span className="text-xs text-red-700">{msg}</span>}
      </div>
    </div>
  );
};

const App = () => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [isCompact, setIsCompact] = useState(
    typeof window !== "undefined" ? window.innerWidth < 1024 : true
  );

  useEffect(() => {
    if (loading) return;
    const uid = user?._id || user?.id;
    const key = uid ? `theme:${uid}` : "theme:guest";
    let isDark = false;
    try {
      const saved = localStorage.getItem(key);
      if (saved === "dark" || saved === "light") {
        isDark = saved === "dark";
      } else {
        // fallback for existing users who had global theme before per-user setting
        isDark = localStorage.getItem("theme") === "dark";
        if (uid) localStorage.setItem(key, isDark ? "dark" : "light");
      }
      localStorage.setItem("theme", isDark ? "dark" : "light"); // sync fast-paint hint
    } catch {
      isDark = false;
    }
    document.documentElement.classList.toggle("dark", isDark);
  }, [user?._id, user?.id, loading]);

  useEffect(() => {
    const loadAdsConfig = async () => {
      try {
        const res = await api.get("/ads/config");
        const enabled = !!res.data?.config?.adsPreviewEnabled;
        localStorage.setItem("adsPreviewEnabled", enabled ? "true" : "false");
      } catch (_) {
        // keep existing local value
      }
    };
    loadAdsConfig();
  }, []);

  useEffect(() => {
    const handleResize = () => setIsCompact(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isAdmin = user?.role === "admin";
  const isAuthPage =
    location.pathname === "/login" || location.pathname === "/register";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-txt-light text-txt-gray">
        Loading...
      </div>
    );
  }

  // Auth pages: simple centered layout
  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-txt-light">
        <main className="max-w-4xl mx-auto px-4 py-8">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/community-guidelines" element={<CommunityGuidelinesPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/cookie-policy" element={<CookiePolicyPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </main>
      </div>
    );
  }

  const routes = (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/explore" element={<Explore />} />
      <Route
        path="/notifications"
        element={
          <Protected>
            <NotificationsPage />
          </Protected>
        }
      />
      <Route path="/post/:id" element={<PostDetail />} />
      <Route
        path="/messages"
        element={
          <Protected>
            <Messages />
          </Protected>
        }
      />
      <Route
        path="/bookmarks"
        element={
          <Protected>
            <Bookmarks />
          </Protected>
        }
      />
      <Route path="/profile/:id?" element={<Profile />} />
      <Route
        path="/earnings"
        element={
          <Protected>
            <Earnings />
          </Protected>
        }
      />
      <Route
        path="/rewards"
        element={
          <Protected>
            <Rewards />
          </Protected>
        }
      />
      <Route
        path="/boost"
        element={
          <Protected>
            <Boost />
          </Protected>
        }
      />
      <Route
        path="/settings"
        element={
          <Protected>
            <Settings />
          </Protected>
        }
      />
      <Route
        path="/edit-profile"
        element={
          <Protected>
            <EditProfile />
          </Protected>
        }
      />
      <Route
        path="/admin"
        element={
          isAdmin ? (
            <AdminDashboard />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/community-guidelines" element={<CommunityGuidelinesPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/cookie-policy" element={<CookiePolicyPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  // Mobile/tablet layout
  if (isCompact) {
    return (
      <div className="flex flex-col min-h-screen bg-txt-light">
        <SuspensionBanner />
        <main className="flex-1 overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          {routes}
          <footer className="px-4 py-4 border-t border-txt-light bg-white">
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-txt-gray">
              <Link to="/about" className="hover:text-txt-black hover:underline">About</Link>
              <Link to="/privacy-policy" className="hover:text-txt-black hover:underline">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-txt-black hover:underline">Terms</Link>
              <Link to="/community-guidelines" className="hover:text-txt-black hover:underline">Guidelines</Link>
              <Link to="/cookie-policy" className="hover:text-txt-black hover:underline">Cookies</Link>
              <Link to="/contact" className="hover:text-txt-black hover:underline">Contact</Link>
            </div>
            <p className="mt-2 text-center text-[11px] text-txt-gray">© 2027 TxtEarn</p>
          </footer>
        </main>
        <BottomNav />
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="flex min-h-screen bg-txt-light">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <SuspensionBanner />
        <main className="flex-1 overflow-y-auto">{routes}</main>
      </div>
    </div>
  );
};

export default App;
