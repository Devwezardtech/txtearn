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
    <div className="min-h-screen flex items-center justify-center bg-txt-light px-4">
      <div className="w-full max-w-md">
        <div className="space-y-4">
          <GoogleSignInButton text="signup_with" />

          <div className="flex items-center gap-3">
            <div className="h-px bg-txt-light flex-1" />
            <span className="text-xs text-txt-gray">or</span>
            <div className="h-px bg-txt-light flex-1" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1 text-txt-dark">Username</label>
              <input
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.replace(/[^A-Za-z]/g, "") })}
                className="input"
                autoComplete="username"
                minLength={3}
                maxLength={20}
                placeholder="Letters only"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-txt-dark">Display name</label>
              <input
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value.replace(/[^A-Za-z\s]/g, "") })}
                className="input"
                autoComplete="nickname"
                maxLength={50}
                placeholder="Letters only"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-txt-dark">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-txt-dark">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input pr-16"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-txt-gray hover:text-txt-black"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <div className="mt-2 space-y-1">
              {passwordRules.map((r) => {
                const ok = r.test(form.password);
                return (
                  <div key={r.key} className={`text-xs ${ok ? "text-txt-black" : "text-txt-gray"}`}>
                    <span className="inline-block w-4">{ok ? "✓" : "•"}</span>
                    {r.label}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-txt-dark">Confirm password</label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                className="input pr-16"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-txt-gray hover:text-txt-black"
              >
                {showConfirm ? "Hide" : "Show"}
              </button>
            </div>
            {form.confirmPassword.length > 0 && (
              <div className={`mt-1 text-xs ${passwordsMatch ? "text-txt-black" : "text-red-600"}`}>
                {passwordsMatch ? "Passwords match." : "Passwords do not match."}
              </div>
            )}
          </div>

          {error && <div className="text-sm text-red-600">{error}</div>}
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? "Creating account..." : "Sign up"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-txt-gray">
          Already have an account? <Link to="/login" className="txt-link">Log in</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
