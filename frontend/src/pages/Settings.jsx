import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

const SettingsPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [changePassword, setChangePassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    setLoading(false);
  }, [user]);

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    if (changePassword.newPassword !== changePassword.confirmPassword) {
      setSuccessMessage("Passwords do not match.");
      return;
    }
    try {
      await api.post("/auth/change-password", {
        currentPassword: changePassword.currentPassword,
        newPassword: changePassword.newPassword,
      });
      setSuccessMessage("Password changed successfully. Please log in again.");
      setChangePassword({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowChangePassword(false);
      setTimeout(async () => {
        try { await logout(); } catch {}
        navigate("/login");
      }, 1200);
    } catch (err) {
      setSuccessMessage(err?.response?.data?.message || "Failed to change password. Please try again.");
    }
  };

  if (loading) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h2 className="text-xl font-bold text-txt-black mb-6">Settings</h2>
      {successMessage && (
        <div className="mb-4 p-3 rounded-lg border border-txt-light bg-white text-sm text-txt-dark">
          {successMessage}
        </div>
      )}

      {/* Change Password Section */}
      <div className="txt-card p-6 mb-8">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Change Password</h3>
        {showChangePassword ? (
          <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">
                Current password
              </label>
              <input
                type="password"
                value={changePassword.currentPassword}
                onChange={(e) =>
                  setChangePassword({ ...changePassword, currentPassword: e.target.value })}
                className="txt-input"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">
                New password
              </label>
              <input
                type="password"
                value={changePassword.newPassword}
                onChange={(e) =>
                  setChangePassword({ ...changePassword, newPassword: e.target.value })}
                className="txt-input"
                required
                minLength={8}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-txt-black mb-1">
                Confirm new password
              </label>
              <input
                type="password"
                value={changePassword.confirmPassword}
                onChange={(e) =>
                  setChangePassword({ ...changePassword, confirmPassword: e.target.value })}
                className="txt-input"
                required
                minLength={8}
              />
            </div>
            <button type="submit" className="txt-btn txt-btn-primary txt-btn-full w-full">
              Change Password
            </button>
          </form>
        ) : (
          <button
            onClick={() => setShowChangePassword(true)}
            className="txt-btn txt-btn-outline txt-btn-full w-full"
          >
            Change password
          </button>
        )}
      </div>

      {/* Account Status Section */}
      <div className="txt-card p-6">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Account Status</h3>
        <p className="text-sm text-txt-gray mb-4">
          Your account is currently active. You can deactivate your account at any time.
        </p>
        <button
          onClick={() => navigate("/account-deactivation")}
          className="txt-btn txt-btn-danger txt-btn-full w-full"
        >
          Deactivate Account
        </button>
        <p className="mt-3 text-sm text-txt-gray">
          <a href="/account-deletion" className="txt-link">
            Request Account Deletion
          </a>
        </p>
      </div>

      {/* Notification Preferences */}
      <div className="txt-card p-6">
        <h3 className="text-sm font-semibold text-txt-black uppercase tracking-wider mb-3">Notification Preferences</h3>
        <p className="text-sm text-txt-gray mb-4">
          Choose the types of notifications you receive.
        </p>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              className="rounded border border-txt-gray bg-white py-2 px-4"
              checked
            />
            <span className="font-medium text-txt-black">Post notifications</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              className="rounded border border-txt-gray bg-white py-2 px-4"
              checked
              />
            <span className="font-medium text-txt-black">Comment notifications</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              className="rounded border border-txt-gray bg-white py-2 px-4"
              checked
              />
            <span className="font-medium text-txt-black">Follow notifications</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              className="rounded border border-txt-gray bg-white py-2 px-4"
              checked
              />
            <span className="font-medium text-txt-black">Message notifications</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;