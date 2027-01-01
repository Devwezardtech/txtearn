import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import GoogleSignInButton from "../components/GoogleSignInButton";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate("/");
    } catch (err) {
      const data = err.response?.data;
      const details = Array.isArray(data?.errors) ? data.errors.map((x) => x.message).filter(Boolean) : [];
      setError(details[0] || data?.message || "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-txt-light px-3 sm:px-4 flex items-center justify-center">
      <div className="w-full max-w-md max-h-[100dvh]">
        <div className="bg-white border border-txt-light rounded-2xl shadow-sm p-4 sm:p-6">
          <div className="space-y-2.5">
            <GoogleSignInButton text="signin_with" />

            <div className="flex items-center gap-3">
              <div className="h-px bg-txt-light flex-1" />
              <span className="text-[11px] text-txt-gray uppercase tracking-wide">or</span>
              <div className="h-px bg-txt-light flex-1" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 mt-4">
            <div>
              <label htmlFor="login-email" className="block text-xs sm:text-sm font-medium mb-1 text-txt-dark">Email</label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input !py-2 !text-sm"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs sm:text-sm font-medium mb-1 text-txt-dark">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input !py-2 !text-sm pr-14"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] sm:text-xs font-medium text-txt-gray hover:text-txt-black px-1 py-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>}

            <button type="submit" disabled={submitting} className="btn-primary w-full !py-2.5 text-sm">
              {submitting ? "Signing in..." : "Log in"}
            </button>
          </form>

          <p className="mt-4 text-center text-xs sm:text-sm text-txt-gray">
            Don&apos;t have an account?{" "}
            <Link to="/register" className="txt-link font-medium">Sign up</Link>
          </p>

          <div className="mt-4 pt-3 border-t border-txt-light flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-txt-gray">
            <Link to="/about" className="hover:text-txt-black hover:underline">About</Link>
            <Link to="/privacy-policy" className="hover:text-txt-black hover:underline">Privacy</Link>
            <Link to="/terms" className="hover:text-txt-black hover:underline">Terms</Link>
            <Link to="/contact" className="hover:text-txt-black hover:underline">Contact</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
