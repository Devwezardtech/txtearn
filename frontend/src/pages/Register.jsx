import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import GoogleSignInButton from "../components/GoogleSignInButton";

const passwordRules = [
  { key: "len", label: "At least 8 characters", test: (v) => v.length >= 8 },
  { key: "lower", label: "One lowercase letter", test: (v) => /[a-z]/.test(v) },
  { key: "upper", label: "One uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { key: "num", label: "One number", test: (v) => /[0-9]/.test(v) },
  { key: "special", label: "One special character", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

const Register = () => {
  const [form, setForm] = useState({ email: "", username: "", password: "", confirmPassword: "", displayName: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { register } = useAuth();

  const passwordOk = passwordRules.every((r) => r.test(form.password));
  const passwordsMatch = form.password.length > 0 && form.password === form.confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const username = form.username.trim();
    const displayName = form.displayName.trim();

    if (!/^[A-Za-z]{3,20}$/.test(username)) {
      setError("Username must be 3-20 letters only (A-Z).");
      return;
    }
    if (displayName && !/^[A-Za-z\s]+$/.test(displayName)) {
      setError("Display name must contain letters only.");
      return;
    }
    if (!passwordOk) {
      setError("Please use a stronger password that meets all requirements.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        email: form.email.trim(),
        username,
        password: form.password,
        displayName,
      });
      navigate("/");
    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;
      const msg = data?.message;
      const details = Array.isArray(data?.errors) ? data.errors.map((x) => x.message).filter(Boolean) : [];
      if (status === 429) {
        setError(msg || "Too many attempts. Please wait a few minutes and try again.");
      } else if (details.length) {
        setError(details[0]);
      } else {
        setError(msg || "Registration failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-txt-light px-3 sm:px-4 flex items-center justify-center">
      <div className="w-full max-w-md max-h-[100dvh]">
        <div className="bg-white border border-txt-light rounded-2xl shadow-sm p-3 sm:p-5">
          <div className="space-y-2">
            <GoogleSignInButton text="signup_with" />
            <div className="flex items-center gap-2">
              <div className="h-px bg-txt-light flex-1" />
              <span className="text-[10px] text-txt-gray uppercase tracking-wide">or</span>
              <div className="h-px bg-txt-light flex-1" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2 mt-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="reg-username" className="block text-[11px] sm:text-xs font-medium mb-0.5 text-txt-dark">Username</label>
                <input
                  id="reg-username"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value.replace(/[^A-Za-z]/g, "") })}
                  className="input !py-1.5 !px-2.5 !text-[13px] sm:!text-sm"
                  autoComplete="username"
                  minLength={3}
                  maxLength={20}
                  placeholder=""
                />
              </div>
              <div>
                <label htmlFor="reg-displayname" className="block text-[11px] sm:text-xs font-medium mb-0.5 text-txt-dark">Display name</label>
                <input
                  id="reg-displayname"
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value.replace(/[^A-Za-z\s]/g, "") })}
                  className="input !py-1.5 !px-2.5 !text-[13px] sm:!text-sm"
                  autoComplete="nickname"
                  maxLength={50}
                  placeholder=""
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-[11px] sm:text-xs font-medium mb-0.5 text-txt-dark">Email</label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input !py-1.5 !px-2.5 !text-[13px] sm:!text-sm"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-[11px] sm:text-xs font-medium mb-0.5 text-txt-dark">Password</label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input !py-1.5 !px-2.5 !text-[13px] sm:!text-sm pr-12"
                  autoComplete="new-password"
                  placeholder="Create a password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] sm:text-xs font-medium text-txt-gray hover:text-txt-black px-1 py-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5">
                {passwordRules.map((r) => {
                  const ok = r.test(form.password);
                  return (
                    <div key={r.key} className={`text-[9px] sm:text-[10px] leading-tight ${ok ? "text-green-700" : "text-txt-gray"}`}>
                      <span className="inline-block w-3">{ok ? "✓" : "•"}</span>
                      {r.label}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-[11px] sm:text-xs font-medium mb-0.5 text-txt-dark">Confirm password</label>
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirm ? "text" : "password"}
                  required
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="input !py-1.5 !px-2.5 !text-[13px] sm:!text-sm pr-12"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] sm:text-xs font-medium text-txt-gray hover:text-txt-black px-1 py-1"
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>
              {form.confirmPassword.length > 0 && (
                <div className={`mt-0.5 text-[10px] ${passwordsMatch ? "text-green-700" : "text-red-600"}`}>
                  {passwordsMatch ? "Passwords match." : "Passwords do not match."}
                </div>
              )}
            </div>

            {error && <div className="text-[11px] sm:text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-2.5 py-1">{error}</div>}

            <button type="submit" disabled={submitting} className="btn-primary w-full !py-2 text-sm">
              {submitting ? "Creating account..." : "Sign up"}
            </button>

            <p className="text-center text-[11px] sm:text-xs text-txt-gray">
              Already have an account? <Link to="/login" className="txt-link font-medium">Log in</Link>
            </p>

            <div className="pt-2 border-t border-txt-light flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px] text-txt-gray">
              <Link to="/about" className="hover:text-txt-black hover:underline">About</Link>
              <Link to="/privacy-policy" className="hover:text-txt-black hover:underline">Privacy</Link>
              <Link to="/terms" className="hover:text-txt-black hover:underline">Terms</Link>
              <Link to="/contact" className="hover:text-txt-black hover:underline">Contact</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;
