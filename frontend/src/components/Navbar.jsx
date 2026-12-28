import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="bg-white border-b border-txt-gray sticky top-0 z-50">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl text-txt-black">
            <span className="font-mono text-xs bg-txt-black text-txt-white px-1.5 rounded">TXT</span>
            TxtEarn
          </Link>

          <div className="flex items-center gap-2">
            {/* Desktop actions */}
            <div className="hidden lg:flex items-center gap-2">
              <Link
                to="/"
                className={`px-3 py-2 rounded-full text-sm font-medium transition ${
                  isActive("/") ? "bg-txt-black text-txt-white" : "text-txt-gray hover:bg-txt-light"
                }`}
              >
                Home
              </Link>
              {user ? (
                <>
                  <Link
                    to="/profile"
                    className={`px-3 py-2 rounded-full text-sm font-medium transition ${
                      isActive("/profile") ? "bg-txt-black text-txt-white" : "text-txt-gray hover:bg-txt-light"
                    }`}
                  >
                    Profile
                  </Link>
                  <button
                    onClick={logout}
                    className="px-3 py-2 rounded-full text-sm font-medium text-txt-dark hover:bg-txt-light transition"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="px-3 py-2 rounded-full text-sm font-medium text-txt-gray hover:bg-txt-light transition">
                    Log in
                  </Link>
                  <Link to="/register" className="btn-primary">
                    Sign up
                  </Link>
                </>
              )}
            </div>

            {/* Mobile/tablet compact actions (bottom nav handles primary navigation) */}
            <div className="flex lg:hidden items-center gap-2">
              {user ? (
                <button
                  onClick={logout}
                  className="px-3 py-2 rounded-full text-sm font-medium text-txt-dark hover:bg-txt-light transition"
                  aria-label="Log out"
                >
                  Log out
                </button>
              ) : (
                <>
                  <Link to="/login" className="px-3 py-2 rounded-full text-sm font-medium text-txt-gray hover:bg-txt-light transition">
                    Log in
                  </Link>
                  <Link to="/register" className="btn-primary text-sm px-3 py-2">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
