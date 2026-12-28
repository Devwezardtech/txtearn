import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const createOpen = location.pathname === "/" && new URLSearchParams(location.search).get("create") === "1";

  const handleCreate = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (createOpen) {
      navigate("/", { replace: true });
    } else {
      navigate("/?create=1");
    }
  };

  const itemClass = (active) =>
    `flex flex-col items-center justify-center gap-1 min-w-[56px] px-1 py-2 text-[11px] leading-tight font-medium transition-colors ${
      active ? "text-txt-black" : "text-txt-gray"
    }`;

  const iconClass = (active) =>
    `w-6 h-6 ${active ? "text-txt-black" : "text-txt-gray"}`;

  return (
    <nav
      className="bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-txt-light"
      aria-label="Primary mobile navigation"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="max-w-lg mx-auto px-2 h-16 flex items-center justify-around">
        {/* Home */}
        <Link to="/" className={itemClass(isActive("/"))} aria-label="Home" aria-current={isActive("/") ? "page" : undefined}>
          <svg className={iconClass(isActive("/"))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V21h14V9.5" />
          </svg>
          <span>Home</span>
        </Link>

        {/* Messages */}
        <Link to="/messages" className={itemClass(isActive("/messages"))} aria-label="Messages" aria-current={isActive("/messages") ? "page" : undefined}>
          <svg className={iconClass(isActive("/messages"))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Messages</span>
        </Link>

        {/* Create */}
        <button
          type="button"
          onClick={handleCreate}
          className="flex items-center justify-center -mt-5"
          aria-label={createOpen ? "Close create post" : "Create post"}
          title={createOpen ? "Close" : "Create post"}
        >
          <span className="w-14 h-14 rounded-full bg-txt-black text-txt-white flex items-center justify-center shadow-txt-md border-4 border-white">
            {createOpen ? (
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            ) : (
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            )}
          </span>
        </button>

        {/* Notifications */}
        <Link to="/notifications" className={itemClass(isActive("/notifications"))} aria-label="Notifications" aria-current={isActive("/notifications") ? "page" : undefined}>
          <svg className={iconClass(isActive("/notifications"))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          <span className="min-[375px]:hidden">Alerts</span>
          <span className="hidden min-[375px]:inline">Notifications</span>
        </Link>

        {/* Profile */}
        <Link to="/profile" className={itemClass(isActive("/profile"))} aria-label="Profile" aria-current={isActive("/profile") ? "page" : undefined}>
          <svg className={iconClass(isActive("/profile"))} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 21a8 8 0 0 0-16 0" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>Profile</span>
        </Link>
      </div>
    </nav>
  );
};

export default BottomNav;
