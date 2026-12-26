import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const EditProfile = () => {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    displayName: "",
    username: "",
    bio: "",
    country: "",
    avatar: "",
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName || user.username || "",
      username: user.username || "",
      bio: user.bio || "",
      country: user.country || "",
      avatar: user.avatar || "",
      // Keep existing username stable until the user explicitly edits it.
      usernameTouched: !!user.username,
    });
  }, [user]);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  const onAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("Please select an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image must be 5MB or less.");
      return;
    }
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setMessage("");
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    const displayName = form.displayName.trim();
    const username = form.username.trim().toLowerCase();
    if (!displayName || !/^[A-Za-z\s]+$/.test(displayName)) {
      setMessage("Display name must contain letters only.");
      setSaving(false);
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setMessage("Username must be 3-20 characters (lowercase letters, numbers, underscore).");
      setSaving(false);
      return;
    }
    try {
      let avatarUrl = form.avatar;

      // Upload new avatar to Cloudinary via backend (MongoDB stores URL only)
      if (avatarFile) {
        const fd = new FormData();
        fd.append("avatar", avatarFile);
        const uploadRes = await api.post("/users/me/avatar", fd);
        avatarUrl = uploadRes.data?.avatar || uploadRes.data?.user?.avatar || avatarUrl;
      }

      await updateProfile({
        displayName,
        username,
        bio: form.bio,
        country: form.country,
        avatar: avatarUrl,
      });

      setForm((p) => ({ ...p, avatar: avatarUrl }));
      setAvatarFile(null);
      setMessage("Profile updated.");
      setTimeout(() => navigate(`/profile/${user?._id || "me"}`), 600);
    } catch (err) {
      setMessage(err?.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return <div className="text-center py-20 text-txt-gray">Loading...</div>;

  const shownAvatar = avatarPreview || form.avatar;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="txt-card p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-txt-black">Edit profile</h2>
          <button type="button" onClick={() => navigate(-1)} className="text-sm text-txt-gray hover:text-txt-black">Back</button>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-txt-black mb-2">Profile photo</label>
            <div className="flex items-center gap-4">
              {shownAvatar ? (
                <img src={shownAvatar} alt="Avatar preview" className="w-20 h-20 rounded-full object-cover border border-txt-light bg-white" />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center text-xl font-bold text-txt-dark">
                  {(form.displayName || user.username || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <input type="file" accept="image/*" onChange={onAvatarChange} className="block text-sm text-txt-gray" />
                <p className="text-xs text-txt-gray mt-1">Upload a photo (saved to Cloudinary, URL stored in your profile).</p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Display name</label>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => {
                const displayName = e.target.value.replace(/[^A-Za-z\s]/g, "");
                setForm((p) => ({
                  ...p,
                  displayName,
                  // Auto-suggest username from display name unless the user has manually customized it.
                  username: p.usernameTouched ? p.username : displayName.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "").slice(0, 20),
                }));
              }}
              className="txt-input"
              placeholder="Your name"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20), usernameTouched: true })}
              className="txt-input"
              placeholder="your_username"
              required
            />
            <p className="text-xs text-txt-gray mt-1">This is your handle: @{form.username || "username"}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Bio</label>
            <textarea
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="txt-textarea"
              rows={3}
              placeholder="Tell people who you are..."
              maxLength={160}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-txt-black mb-1">Country</label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="txt-input"
            >
              <option value="">Select country</option>
              <option value="USA">United States</option>
              <option value="CA">Canada</option>
              <option value="GB">United Kingdom</option>
              <option value="AU">Australia</option>
              <option value="DE">Germany</option>
              <option value="PH">Philippines</option>
            </select>
          </div>

          {message && <div className="text-sm text-txt-gray">{message}</div>}

          <button type="submit" className="txt-btn txt-btn-primary w-full" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default EditProfile;
