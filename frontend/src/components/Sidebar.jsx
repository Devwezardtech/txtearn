import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

const Sidebar = () => {
  const { user } = useAuth();
  const location = useLocation();

  const isActive = (path) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  const items = [
    { label: "Home", path: "/", icon: "🏠" },
    { label: "Explore", path: "/explore", icon: "🔍" },
    { label: "Notifications", path: "/notifications", icon: "🔔" },
    { label: "Messages", path: "/messages", icon: "💬" },
    { label: "Bookmarks", path: "/bookmarks", icon: "🔖" },
    { label: "Profile", path: "/profile", icon: "👤" },
    { label: "Earnings", path: "/earnings", icon: "💰" },
    { label: "Rewards", path: "/rewards", icon: "🎁" },
    { label: "Boost", path: "/boost", icon: "🚀" },
    { label: "Settings", path: "/settings", icon: "⚙️" },
  ];

  if (user?.role === "admin") {
    items.push({ label: "Admin", path: "/admin", icon: "🛡️" });
  }

  return (
    <aside className="bg-white border-r border-txt-gray flex flex-col w-64 shrink-0 sticky top-0 h-screen">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-txt-light">
        <Logo withTagline />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isActive(item.path);
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-txt-black text-txt-white"
                      : "text-txt-dark hover:bg-txt-light"
                  }`}
                >
                  <span className="text-base w-5 text-center" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-txt-light px-4 py-4">
        <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs text-txt-gray">
          <Link to="/about" className="hover:text-txt-black hover:underline">About</Link>
          <Link to="/privacy-policy" className="hover:text-txt-black hover:underline">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-txt-black hover:underline">Terms</Link>
          <Link to="/community-guidelines" className="hover:text-txt-black hover:underline">Guidelines</Link>
          <Link to="/contact" className="hover:text-txt-black hover:underline">Contact</Link>
          <Link to="/cookie-policy" className="hover:text-txt-black hover:underline">Cookie Policy</Link>
        </div>
        <p className="mt-3 text-[11px] text-txt-gray">© 2027 TxtEarn</p>
      </div>
    </aside>
  );
};

export default Sidebar;
