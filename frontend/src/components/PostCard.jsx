import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket, usePresence } from "../context/SocketContext";
import { formatCount } from "../utils/format";
import BoostPage from "../pages/Boost";
import FeedAdCard from "./FeedAdCard";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx, text, maxWidth) {
  const out = [];
  const paragraphs = String(text || "").split(/\n/);
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) { out.push(""); continue; }
    let line = "";
    for (const word of words) {
      let token = word;
      // Break very long words/tokens so they don't overflow the image width
      while (ctx.measureText(token).width > maxWidth) {
        let cut = token.length;
        while (cut > 1 && ctx.measureText(token.slice(0, cut)).width > maxWidth) cut--;
        const chunk = token.slice(0, Math.max(1, cut));
        if (line) { out.push(line); line = ""; }
        out.push(chunk);
        token = token.slice(Math.max(1, cut));
      }
      if (!token) continue;
      const test = line ? line + " " + token : token;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = token;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [""];
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function formatPostTime(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";

  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 30) {
    const weeks = Math.floor(diffDay / 7);
    return weeks === 1 ? "Last week" : `${weeks}w ago`;
  }
  if (diffDay < 365) {
    const months = Math.floor(diffDay / 30);
    return months === 1 ? "Last month" : `${months}mo ago`;
  }
  const years = Math.floor(diffDay / 365);
  return years === 1 ? "Last year" : `${years}y ago`;
}

const VISITOR_ID_KEY = "txtearn_visitor_id";

function getOrCreateVisitorId() {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id =
        (globalThis.crypto?.randomUUID && globalThis.crypto.randomUUID()) ||
        `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

/**
 * PostCard
 * 1. User profile picture
 * 2. Username and timestamp
 * 3. Post text
 * 4. Advertisement placement (if applicable)
 * 5. Like, Comment, Share/Repost, Bookmark actions
 */
const PostCard = ({ post, showBoostAction = false, showShareAction = false }) => {
  const { user: authUser } = useAuth();
  const socket = useSocket();
  const [liked, setLiked] = useState(!!post.userLiked);
  const [likes, setLikes] = useState(post.likesCount || 0);
  const [bookmarked, setBookmarked] = useState(!!(post.userBookmarked || post.bookmarked));
  const [reposted, setReposted] = useState(!!post.userReposted);
  const [reposts, setReposts] = useState(post.repostsCount || 0);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [views, setViews] = useState(post.viewsCount || 0);

  // Per-post ad (belongs to this post/user). Realtime: show only when filled.
  const adRef = useRef(null);
  const viewFiredKeyRef = useRef("");
  const [adFilled, setAdFilled] = useState(false);
  const adsPreview = typeof window !== "undefined" && localStorage.getItem("adsPreviewEnabled") === "true";
  const postOwnerId = post?.user?._id || post?.user;
  const isOwnPost = !!authUser?._id && !!postOwnerId && String(authUser._id) === String(postOwnerId);
  const onlineUserIds = usePresence();
  const isUserOnline = !!postOwnerId && onlineUserIds.has(String(postOwnerId));

  useEffect(() => {
    if (!socket || !postOwnerId) return;
    socket.emit("presence:query", [String(postOwnerId)]);
  }, [socket, postOwnerId]);
  useEffect(() => {
    if (isOwnPost) return;
    const el = adRef.current;
    if (!el) return;
    const update = () => {
      const status = el.getAttribute("data-ad-status");
      setAdFilled(status === "filled");
      if (status === "unfilled") el.style.display = "none";
    };
    const observer = new MutationObserver(update);
    observer.observe(el, { attributes: true, attributeFilter: ["data-ad-status", "data-adsbygoogle-status"] });
    try {
      if (!el.getAttribute("data-adsbygoogle-status")) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (_) {}
    update();
    return () => observer.disconnect();
  }, [post?._id]);

  const navigate = useNavigate();
  const requireAuth = () => {
    if (authUser?._id) return true;
    navigate("/login");
    return false;
  };

  const [likeBusy, setLikeBusy] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [repostBusy, setRepostBusy] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [commentActionBusyId, setCommentActionBusyId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [boostOpen, setBoostOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [instagramBusy, setInstagramBusy] = useState(false);
  const [shareAspect, setShareAspect] = useState("1:1");
  const [shareSizeMenuOpen, setShareSizeMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content || "");
  const [editBusy, setEditBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [localContent, setLocalContent] = useState(post.content || "");
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'post'|'comment', id, parentId? }

  const initialFollow = (typeof post.userFollowing === "boolean")
    ? post.userFollowing
    : (typeof post.isFollowing === "boolean" ? post.isFollowing : (typeof post.followStatus === "string" ? post.followStatus === "following" : null));
  const [following, setFollowing] = useState(initialFollow);
  const [followBusy, setFollowBusy] = useState(false);

  const user = post.user || {};
  const time = formatPostTime(post.createdAt);
  const fullTime = post.createdAt ? new Date(post.createdAt).toLocaleString() : "";

  const canFollow = !!authUser && !!user._id && String(authUser._id) !== String(user._id);

  useEffect(() => {
    let cancelled = false;
    const loadFollow = async () => {
      if (!canFollow) return;
      // If post already includes follow state, skip extra request (prevents flicker).
      if (initialFollow !== null) return;
      try {
        const res = await api.get(`/follows/${user._id}/status`);
        if (!cancelled) setFollowing(!!res.data?.following);
      } catch {
        if (!cancelled) setFollowing((prev) => (prev === null ? false : prev));
      }
    };
    loadFollow();
    return () => { cancelled = true; };
  }, [canFollow, user._id]);

  useEffect(() => {
    if (!post?._id) return;
    const fireKey = `${post._id}|${authUser?._id || "guest"}`;
    if (viewFiredKeyRef.current === fireKey) return; // prevent double-fire (e.g. React StrictMode remount)
    viewFiredKeyRef.current = fireKey;

    const payload = { postId: post._id };
    if (!authUser?._id) {
      const visitorId = getOrCreateVisitorId();
      if (!visitorId) return; // cannot identify guest reliably; do not send anonymous view
      payload.visitorId = visitorId;
    }
    api.post("/views", payload).then((res) => {
      if (typeof res.data?.viewsCount === "number") setViews(res.data.viewsCount);
    }).catch(() => {});
  }, [post?._id, authUser?._id]);

  useEffect(() => {
    if (!socket || !post?._id) return;
    const onViewed = (payload) => {
      if (String(payload?.postId) === String(post._id) && typeof payload.viewsCount === "number") {
        setViews(payload.viewsCount);
      }
    };
    socket.on("post:viewed", onViewed);
    return () => socket.off("post:viewed", onViewed);
  }, [socket, post?._id]);

  const toggleLike = async () => {
    if (!requireAuth()) return;
    if (likeBusy) return;
    setLikeBusy(true);
    setActionError("");
    try {
      const res = await api.post("/likes", { postId: post._id });
      if (res.data?.success) {
        const nextLiked = !!res.data.liked;
        setLiked(nextLiked);
        setLikes((prev) => Math.max(0, prev + (nextLiked ? 1 : -1)));
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not update like.");
    } finally {
      setLikeBusy(false);
    }
  };

  const toggleBookmark = async () => {
    if (!requireAuth()) return;
    if (bookmarkBusy) return;
    setBookmarkBusy(true);
    setActionError("");
    try {
      const res = await api.post(`/bookmarks/${post._id}`);
      if (res.data?.success) {
        setBookmarked(!!res.data.bookmarked);
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not update bookmark.");
    } finally {
      setBookmarkBusy(false);
    }
  };

  const toggleFollow = async () => {
    if (!requireAuth()) return;
    if (followBusy || !canFollow) return;
    setFollowBusy(true);
    setActionError("");
    try {
      if (following) {
        const res = await api.post(`/follows/${user._id}/unfollow`);
        if (res.data?.success) setFollowing(false);
      } else {
        const res = await api.post(`/follows/${user._id}/follow`);
        if (res.data?.success) setFollowing(true);
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Could not update follow.";
      if (msg.toLowerCase().includes("already following")) setFollowing(true);
      else setActionError(msg);
    } finally {
      setFollowBusy(false);
    }
  };

  const handleRepost = async () => {
    if (!requireAuth()) return;
    if (repostBusy || reposted) return;
    setRepostBusy(true);
    setActionError("");
    try {
      const res = await api.post("/reposts", { postId: post._id });
      if (res.data?.success) {
        setReposted(true);
        setReposts((prev) => prev + 1);
      }
    } catch (err) {
      const msg = err.response?.data?.message || "Could not repost.";
      setActionError(msg);
      if (msg.toLowerCase().includes("already reposted")) {
        setReposted(true);
      }
    } finally {
      setRepostBusy(false);
    }
  };

  const shareUrl = `${window.location.origin}/post/${post._id}`;

  const handleDeletePost = async () => {
    if (!isOwnPost || editBusy) return;
    setConfirmAction({ type: "post", id: post._id });
  };

  const confirmDeletePost = async () => {
    if (!isOwnPost || editBusy) return;
    setEditBusy(true);
    setActionError("");
    try {
      await api.delete(`/posts/${post._id}`);
      setDeleted(true);
      setMenuOpen(false);
      setConfirmAction(null);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete post.");
    } finally {
      setEditBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!isOwnPost || editBusy) return;
    const next = (editContent || "").trim();
    if (!next) { setActionError("Post content is required."); return; }
    setEditBusy(true);
    setActionError("");
    try {
      const res = await api.put(`/posts/${post._id}`, { content: next });
      const updated = res.data?.post?.content ?? next;
      setLocalContent(updated);
      setEditing(false);
      setMenuOpen(false);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not update post.");
    } finally {
      setEditBusy(false);
    }
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1500);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1500);
    }
  };

  const shareToFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, "_blank", "noopener,noreferrer,width=600,height=500");
  };
  const shareToX = () => {
    const text = (post.content || "").slice(0, 200);
    window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer,width=600,height=500");
  };
  const shareToTelegram = () => {
    const text = (post.content || "").slice(0, 200);
    window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer,width=600,height=500");
  };
  const nativeShare = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "TxtEarn post", text: (post.content || "").slice(0, 120), url: shareUrl }); } catch {}
      return;
    }
    copyShareLink();
  };

  const buildShareCanvas = async (aspect, options = {}) => {
    const aspectPresets = {
      "1:1": { w: 1080, h: 1080, minOuterY: 96 },
      "3:4": { w: 1080, h: 1440, minOuterY: 140 },
      "9:16": { w: 1080, h: 1920, minOuterY: 180 },
    };
    const preset = aspectPresets[aspect] || aspectPresets["1:1"];
    const W = preset.w;
    const H = preset.h; // default 1:1; supports 3:4 and 9:16
    const safeX = Math.max(0, Number(options.safeX || 0)); // extra left/right safe area (used for Instagram)
    const outerX = 16 + safeX; // keep left/right margin tight (+ optional safe area)
    const minOuterY = preset.minOuterY; // extra space on top/bottom (adjusted per aspect)
    const cardX = outerX;
    const cardW = W - outerX * 2;
    const innerX = cardX + 56;
    const contentW = cardW - 112;

    // Measure content
    const measureCanvas = document.createElement("canvas");
    const mctx = measureCanvas.getContext("2d");
    mctx.font = "58px Arial, sans-serif";
    const rawLines = wrapText(mctx, localContent || "", contentW);
    const maxLines = 24;
    const lines = rawLines.slice(0, maxLines);
    const lineH = 78;
    const contentBlockH = Math.max(lineH, lines.length * lineH);

    const topBlock = 210;
    const bottomBlock = 110;
    const cardH = topBlock + contentBlockH + bottomBlock;

    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, W, H);

    // Center the card vertically to create balanced top/bottom space
    const cardY = Math.max(minOuterY, Math.round((H - cardH) / 2));
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Avatar
    const ax = innerX + 8, ay = cardY + 86, ar = 52;
    ctx.fillStyle = "#E2E8F0";
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill();
    let avatarDrawn = false;
    if (user.avatar) {
      try {
        const img = await loadImage(user.avatar);
        ctx.save();
        ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(img, ax - ar, ay - ar, ar * 2, ar * 2);
        ctx.restore();
        avatarDrawn = true;
      } catch {}
    }
    if (!avatarDrawn) {
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 42px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((user.displayName || user.username || "U").charAt(0).toUpperCase(), ax, ay);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }

    // Name / meta
    const name = user.displayName || user.username || "User";
    ctx.fillStyle = "#0F172A";
    ctx.font = "42px Arial, sans-serif";
    ctx.fillText(name, ax + ar + 24, cardY + 72);
    ctx.fillStyle = "#64748B";
    ctx.font = "30px Arial, sans-serif";
    ctx.fillText(`@${user.username || "user"}`, ax + ar + 24, cardY + 116);

    // Content
    ctx.fillStyle = "#0F172A";
    ctx.font = "58px Arial, sans-serif";
    let y = cardY + topBlock;
    for (const line of lines) {
      ctx.fillText(line, innerX, y);
      y += lineH;
    }
    if (rawLines.length > maxLines) {
      ctx.fillStyle = "#64748B";
      ctx.fillText("...", innerX, y);
    }

    // Stats + watermark (fake viral numbers for share image only)
    const rand = (min, max) => Math.floor(min + Math.random() * (max - min + 1));
    const fmt = (n) => {
      if (n >= 1000000) { const v = n / 1000000; return (v >= 10 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, "")) + "M"; }
      const v = n / 1000; return (v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, "")) + "k";
    };
    const fakeLikes = fmt(rand(101000, 1000000));
    const fakeComments = fmt(rand(51000, 993000));
    const fakeReposts = fmt(rand(9500, 989000));
    const fakeViews = fmt(rand(1100000, 5900000));
    const statsY = cardY + cardH - 72;
    ctx.fillStyle = "#64748B";
    ctx.font = "32px Arial, sans-serif";
    ctx.fillText(`♡  ${fakeLikes}    💬  ${fakeComments}    ↻  ${fakeReposts}    ${fakeViews} views`, innerX, statsY);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "28px Arial, sans-serif";
    ctx.fillText("- txtearn", innerX, cardY + cardH - 32);

    return canvas;
  };

  const saveAsPicture = async () => {
    if (savingImage) return;
    setSavingImage(true);
    try {
      const canvas = await buildShareCanvas(shareAspect);
      const a = document.createElement("a");
      a.download = `txtearn-post-${post._id || "share"}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    } catch (e) {
      setActionError("Could not save image.");
    } finally {
      setSavingImage(false);
    }
  };

  const shareToInstagram = async () => {
    if (instagramBusy) return;
    setInstagramBusy(true);
    setActionError("");
    try {
      // Prepare the same image design in 9:16 (Reels-friendly aspect).
      // Add extra left/right safe space for Instagram Reels cropping/zoom.
      const canvas = await buildShareCanvas("9:16", { safeX: 84 });
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Image generation failed");

      const file = new File([blob], `txtearn-post-${post._id || "share"}-reel.png`, { type: "image/png" });

      // Best available web flow: native share sheet with image (mobile can hand off to Instagram).
      let shared = false;
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
          await navigator.share({
            files: [file],
            title: "TxtEarn post",
            text: (post.content || "").slice(0, 120),
          });
          shared = true;
        }
      } catch (shareErr) {
        if (shareErr?.name === "AbortError") return;
        // fall through to download fallback
      }
      if (shared) return;

      // Fallback: download the 9:16 image, then open Instagram Reels create page.
      const a = document.createElement("a");
      a.download = file.name;
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);

      window.open("https://www.instagram.com/reels/create/", "_blank", "noopener,noreferrer");
      setActionError("9:16 image downloaded. Instagram web does not support direct Reel upload/pre-fill from websites; upload the downloaded image in Instagram.");
    } catch (e) {
      if (e?.name !== "AbortError") {
        setActionError("Could not prepare Instagram share. You can use Save as picture (9:16) and upload manually.");
      }
    } finally {
      setInstagramBusy(false);
    }
  };

  const loadComments = async () => {
    setCommentsLoading(true);
    try {
      const res = await api.get(`/comments/post/${post._id}`);
      setComments(res.data?.comments || []);
      setCommentsLoaded(true);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not load comments.");
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (!socket || !post?._id) return;
    const onNewComment = (comment) => {
      if (!comment || String(comment.post) !== String(post._id)) return;
      setComments((prev) => {
        // avoid duplicates
        const exists = prev.some((c) => String(c._id) === String(comment._id)) || prev.some((c) => (c.replies || []).some((r) => String(r._id) === String(comment._id)));
        if (exists) return prev;
        if (comment.parent) {
          return prev.map((c) => String(c._id) === String(comment.parent)
            ? { ...c, replies: [...(c.replies || []), comment] }
            : c);
        }
        return [...prev, { ...comment, replies: comment.replies || [] }];
      });
      if (String(comment.user?._id || comment.user) !== String(authUser?._id)) {
        // count update comes from server/post events elsewhere sometimes; keep simple
      }
    };
    const onCommentLiked = (payload) => {
      if (!payload || String(payload.postId) !== String(post._id)) return;
      const { commentId, likesCount, userId, liked } = payload;
      setComments((prev) => prev.map((c) => {
        if (String(c._id) === String(commentId)) {
          const mine = String(userId) === String(authUser?._id);
          return { ...c, likesCount, ...(mine ? { userLiked: !!liked } : {}) };
        }
        const replies = c.replies || [];
        if (replies.some((r) => String(r._id) === String(commentId))) {
          return {
            ...c,
            replies: replies.map((r) => {
              if (String(r._id) !== String(commentId)) return r;
              const mine = String(userId) === String(authUser?._id);
              return { ...r, likesCount, ...(mine ? { userLiked: !!liked } : {}) };
            }),
          };
        }
        return c;
      }));
    };
    socket.emit("joinRoom", `post:${post._id}`);
    socket.on("newComment", onNewComment);
    socket.on("commentLiked", onCommentLiked);
    return () => {
      socket.off("newComment", onNewComment);
      socket.off("commentLiked", onCommentLiked);
      socket.emit("leaveRoom", `post:${post._id}`);
    };
  }, [socket, post?._id, authUser?._id]);

  const startEditComment = (comment) => {
    setEditingCommentId(String(comment._id));
    setEditingCommentText(comment.content || "");
  };
  const cancelEditComment = () => {
    setEditingCommentId(null);
    setEditingCommentText("");
  };
  const saveEditComment = async (commentId) => {
    const text = (editingCommentText || "").trim();
    if (!text || commentActionBusyId) return;
    setCommentActionBusyId(String(commentId));
    setActionError("");
    try {
      const res = await api.put(`/comments/${commentId}`, { content: text });
      const updatedContent = res.data?.comment?.content ?? text;
      setComments((prev) => prev.map((c) => {
        if (String(c._id) === String(commentId)) return { ...c, content: updatedContent };
        return { ...c, replies: (c.replies || []).map((r) => String(r._id) === String(commentId) ? { ...r, content: updatedContent } : r) };
      }));
      cancelEditComment();
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not update comment.");
    } finally {
      setCommentActionBusyId(null);
    }
  };
  const deleteCommentItem = async (commentId, parentId = null) => {
    if (commentActionBusyId) return;
    setConfirmAction({ type: "comment", id: commentId, parentId });
  };

  const confirmDeleteComment = async (commentId, parentId = null) => {
    if (commentActionBusyId) return;
    setCommentActionBusyId(String(commentId));
    setActionError("");
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => {
        if (!parentId) {
          return prev.filter((c) => String(c._id) !== String(commentId));
        }
        return prev.map((c) => {
          if (String(c._id) !== String(parentId)) return c;
          return { ...c, replies: (c.replies || []).filter((r) => String(r._id) !== String(commentId)) };
        });
      });
      if (String(editingCommentId) === String(commentId)) cancelEditComment();
      setCommentsCount((n) => Math.max(0, n - 1));
      setConfirmAction(null);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete comment.");
    } finally {
      setCommentActionBusyId(null);
    }
  };

  const toggleComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && !commentsLoaded && !commentsLoading) {
      await loadComments();
    }
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const text = commentText.trim();
    if (!text || commentBusy) return;
    setCommentBusy(true);
    setActionError("");
    try {
      const payload = { postId: post._id, content: text };
      if (replyTo?._id) payload.parent = replyTo._id;
      const res = await api.post("/comments", payload);
      if (res.data?.success && res.data.comment) {
        const newComment = res.data.comment;
        const newId = String(newComment._id);
        setComments((prev) => {
          const exists =
            prev.some((c) => String(c._id) === newId) ||
            prev.some((c) => (c.replies || []).some((r) => String(r._id) === newId));
          if (exists) return prev;
          if (replyTo?._id) {
            return prev.map((c) => {
              if (String(c._id) !== String(replyTo._id)) return c;
              const replies = c.replies || [];
              if (replies.some((r) => String(r._id) === newId)) return c;
              return { ...c, replies: [...replies, newComment] };
            });
          }
          return [...prev, { ...newComment, replies: newComment.replies || [] }];
        });
        setCommentsCount((prev) => prev + 1);
        setCommentText("");
        setReplyTo(null);
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not post comment.");
    } finally {
      setCommentBusy(false);
    }
  };

  const toggleCommentLike = async (commentId) => {
    if (!requireAuth()) return;
    if (!commentId) return;
    try {
      const res = await api.post("/likes", { commentId });
      if (res.data?.success) {
        const { liked, likesCount } = res.data;
        setComments((prev) => prev.map((c) => {
          if (String(c._id) === String(commentId)) {
            return {
              ...c,
              userLiked: !!liked,
              likesCount: typeof likesCount === "number" ? likesCount : Math.max(0, (c.likesCount || 0) + (liked ? 1 : -1)),
            };
          }
          const replies = c.replies || [];
          if (replies.some((r) => String(r._id) === String(commentId))) {
            return {
              ...c,
              replies: replies.map((r) => String(r._id) === String(commentId)
                ? {
                    ...r,
                    userLiked: !!liked,
                    likesCount: typeof likesCount === "number" ? likesCount : Math.max(0, (r.likesCount || 0) + (liked ? 1 : -1)),
                  }
                : r),
            };
          }
          return c;
        }));
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not like comment.");
    }
  };

  if (deleted) return null;

  return (
    <article className="bg-white px-6 py-12 space-y-3 border-b border-txt-border">
      <header className="flex items-center gap-2">
        <Link to={user._id ? `/profile/${user._id}` : "/profile"} className="flex items-center gap-2 min-w-0">
          <div className="relative shrink-0">
            <div className="txt-avatar txt-avatar-sm overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt={user.displayName || user.username || "User"} className="w-full h-full object-cover" />
              ) : (
                (user.displayName?.charAt(0) || user.username?.charAt(0) || "?")
              )}
            </div>
            {isUserOnline && (
              <span className="absolute -right-0.5 -bottom-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white" title="Online" aria-label="Online"></span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-txt-black truncate hover:underline">
              {user.displayName || user.username || "User"}
            </div>
            <div className="text-xs text-txt-gray" title={fullTime}>{time}</div>
          </div>
        </Link>
        {canFollow && following !== null && (
          <button
            type="button"
            onClick={toggleFollow}
            disabled={followBusy}
            className={`ml-auto shrink-0 rounded-full px-3 py-1 text-xs font-medium border transition disabled:opacity-60 ${
              following
                ? "border-txt-border text-txt-dark bg-transparent hover:bg-txt-light"
                : "bg-transparent text-txt-dark border-txt-border hover:bg-txt-light dark:bg-[#2F3336] dark:text-[#E7E9EA] dark:border-[#2F3336] dark:hover:bg-[#3a3f44]"
            }`}
            aria-pressed={!!following}
            aria-label={following ? `Unfollow ${user.username || "user"}` : `Follow ${user.username || "user"}`}
          >
            {followBusy ? "..." : following ? "Following" : "Follow"}
          </button>
        )}
        {isOwnPost && (
          <div className="relative ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="w-8 h-8 rounded-full hover:bg-txt-light text-txt-gray hover:text-txt-black flex items-center justify-center"
              aria-label="Post options"
              title="Post options"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
              </svg>
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-9 z-20 w-32 rounded-md border border-txt-light bg-white shadow-sm overflow-hidden">
                <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-txt-light" onClick={() => { setEditing(true); setEditContent(localContent); setMenuOpen(false); }}>Edit</button>
                <button type="button" className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50" onClick={handleDeletePost} disabled={editBusy}>Delete</button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="text-txt-dark text-sm whitespace-pre-wrap break-words">
        {editing ? (
          <div className="space-y-2">
            <textarea
              className="txt-input resize-none"
              rows={3}
              maxLength={5000}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
            />
            <div className="flex items-center gap-2 justify-end">
              <button type="button" className="btn-secondary text-xs py-1 px-3" onClick={() => { setEditing(false); setEditContent(localContent); }} disabled={editBusy}>Cancel</button>
              <button type="button" className="btn-primary text-xs py-1 px-3" onClick={handleSaveEdit} disabled={editBusy}>{editBusy ? "Saving..." : "Save"}</button>
            </div>
          </div>
        ) : (
          localContent
        )}
      </div>

      {!isOwnPost && (
      <div
        className="overflow-hidden"
        data-post-id={post?._id}
        data-user-id={user?._id || ""}
        data-ad-owner="post-user"
        style={(adFilled || (adsPreview && !adFilled)) ? undefined : { maxHeight: 0, padding: 0, margin: 0, border: 0, overflow: "hidden" }}
      >
        <div className="text-[11px] uppercase tracking-wide text-txt-gray mb-1">Sponsored</div>
        {adsPreview && !adFilled && (
          <div className="mb-2 border border-dashed border-txt-light rounded-md bg-txt-light/40 px-3 py-4 text-xs text-txt-gray">
            Ad preview placeholder (real AdSense will appear here when an ad is served).
          </div>
        )}
        <div style={adFilled ? undefined : { maxHeight: 0, overflow: "hidden" }}>
          <ins
            ref={adRef}
            className="adsbygoogle"
            style={{ display: "block", width: "100%", maxWidth: "728px", height: "70px" }}
            data-ad-client="ca-pub-8256852908549486"
            data-ad-slot="2634662223"
          />
        </div>
      </div>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-txt-gray">
        <button
          type="button"
          onClick={toggleLike}
          disabled={likeBusy}
          className={`flex items-center gap-1.5 transition ${liked ? "text-brand-accent font-medium" : "hover:text-txt-black"} disabled:opacity-60`}
          aria-pressed={liked}
          aria-label={liked ? "Unlike post" : "Like post"}
        >
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.8 8.6a4.5 4.5 0 0 0-7.8-3L12 6.6l-1-1a4.5 4.5 0 0 0-7.8 3c0 1.4.6 2.7 1.5 3.6L12 19l7.3-6.8c.9-.9 1.5-2.2 1.5-3.6z" />
          </svg>
          <span>{likes}</span>
        </button>

        <button
          type="button"
          onClick={toggleComments}
          className="flex items-center gap-1.5 hover:text-txt-black transition"
          aria-expanded={showComments}
          aria-label="Toggle comments"
        >
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>{commentsCount}</span>
        </button>

        <button
          type="button"
          onClick={handleRepost}
          disabled={repostBusy || reposted}
          className={`flex items-center gap-1.5 transition ${reposted ? "text-green-600 font-medium" : "hover:text-txt-black"} disabled:opacity-60`}
          aria-pressed={reposted}
          aria-label={reposted ? "Reposted" : "Repost"}
        >
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
          <span>{reposts}</span>
        </button>

        <button
          type="button"
          onClick={toggleBookmark}
          disabled={bookmarkBusy}
          className={`flex items-center gap-1.5 transition ${bookmarked ? "text-brand-primary font-medium" : "hover:text-txt-black"} disabled:opacity-60`}
          aria-pressed={bookmarked}
          aria-label={bookmarked ? "Remove bookmark" : "Bookmark"}
        >
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill={bookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 21 12 16 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
          <span>{bookmarked ? "Saved" : "Save"}</span>
        </button>

        {showShareAction && (
          <button
            type="button"
            onClick={() => { setShareCopied(false); setShareSizeMenuOpen(false); setShareOpen(true); }}
            className="flex items-center gap-1.5 hover:text-txt-black transition"
            aria-label="Share post"
            title="Share"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
            <span>Share</span>
          </button>
        )}

        <span className="flex items-center gap-1.5 text-txt-gray" aria-label="Views">
          <span>{formatCount(views)} views</span>
        </span>

        {showBoostAction && isOwnPost && (
          <button
            type="button"
            onClick={() => setBoostOpen(true)}
            className="ml-auto flex items-center gap-1.5 hover:text-txt-black transition font-medium"
            aria-label="Boost this post"
            title="Boost this post"
          >
            <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4c2.5 0 4.5.5 6 2-1.5 1.5-2 3.5-2 6l-3 3-3 1-2 2-1-4-4-1 2-2 1-3 3-3c2.5 0 4.5-.5 6-1z" />
              <path d="M6 14l-2 6 6-2" />
              <path d="M14 7l3 3" />
            </svg>
            <span>Boost</span>
          </button>
        )}
      </div>

      {actionError && <div className="text-xs text-red-600">{actionError}</div>}

      {showComments && (
        <div className="border-t border-txt-light pt-3 space-y-3">
          {commentsLoading ? (
            <div className="text-xs text-txt-gray">Loading comments...</div>
          ) : comments.length === 0 ? (
            <div className="text-xs text-txt-gray">No comments yet.</div>
          ) : (
            <div className="space-y-3">
              {comments.map((c) => {
                const isCommentOwner = !!authUser?._id && String(c.user?._id || c.user) === String(authUser._id);
                const isEditingThis = String(editingCommentId) === String(c._id);
                return (
                <div key={c._id} className="text-sm">
                  <div className="flex items-start gap-2">
                    <div className="w-7 h-7 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center text-[10px] font-semibold text-txt-dark shrink-0">
                      {c.user?.avatar ? <img src={c.user.avatar} alt="" className="w-full h-full object-cover" /> : ((c.user?.displayName || c.user?.username || "U").charAt(0).toUpperCase())}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="bg-txt-light/40 rounded-lg px-3 py-2">
                        <span className="font-medium text-txt-black mr-2">
                          {c.user?.displayName || c.user?.username || "User"}
                        </span>
                        {isEditingThis ? (
                          <div className="mt-2 space-y-2">
                            <input type="text" className="input w-full" value={editingCommentText} onChange={(e) => setEditingCommentText(e.target.value)} maxLength={500} />
                            <div className="flex gap-2 justify-end">
                              <button type="button" className="text-[11px] text-txt-gray hover:text-txt-black" onClick={cancelEditComment}>Cancel</button>
                              <button type="button" className="text-[11px] font-medium text-txt-black hover:underline disabled:opacity-60" disabled={commentActionBusyId === String(c._id)} onClick={() => saveEditComment(c._id)}>{commentActionBusyId === String(c._id) ? "Saving..." : "Save"}</button>
                            </div>
                          </div>
                        ) : (
                          <span className="text-txt-dark break-words">{c.content}</span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-txt-gray">
                        <button
                          type="button"
                          onClick={() => toggleCommentLike(c._id)}
                          className={`flex items-center gap-1 hover:text-txt-black transition ${c.userLiked ? "text-brand-accent font-medium" : ""}`}
                          aria-pressed={!!c.userLiked}
                          aria-label={c.userLiked ? "Unlike comment" : "Like comment"}
                        >
                          <span>♥</span>
                          <span>{c.likesCount || 0}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setReplyTo(c); setCommentText((t) => t || ""); }}
                          className="hover:text-txt-black"
                        >
                          Reply
                        </button>
                        {isCommentOwner && !isEditingThis && (
                          <>
                            <button type="button" onClick={() => startEditComment(c)} className="hover:text-txt-black">Edit</button>
                            <button type="button" onClick={() => deleteCommentItem(c._id, null)} className="hover:text-red-600" disabled={commentActionBusyId === String(c._id)}>Delete</button>
                          </>
                        )}
                      </div>

                      {(c.replies || []).length > 0 && (
                        <div className="mt-2 space-y-2 pl-3 border-l border-txt-light">
                          {c.replies.map((r) => {
                            const isReplyOwner = !!authUser?._id && String(r.user?._id || r.user) === String(authUser._id);
                            const isEditingReply = String(editingCommentId) === String(r._id);
                            return (
                            <div key={r._id} className="flex items-start gap-2">
                              <div className="w-6 h-6 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center text-[9px] font-semibold text-txt-dark shrink-0">
                                {r.user?.avatar ? <img src={r.user.avatar} alt="" className="w-full h-full object-cover" /> : ((r.user?.displayName || r.user?.username || "U").charAt(0).toUpperCase())}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="bg-white border border-txt-light rounded-lg px-3 py-2">
                                  <span className="font-medium text-txt-black mr-2">
                                    {r.user?.displayName || r.user?.username || "User"}
                                  </span>
                                  {isEditingReply ? (
                                    <div className="mt-2 space-y-2">
                                      <input type="text" className="input w-full" value={editingCommentText} onChange={(e) => setEditingCommentText(e.target.value)} maxLength={500} />
                                      <div className="flex gap-2 justify-end">
                                        <button type="button" className="text-[11px] text-txt-gray hover:text-txt-black" onClick={cancelEditComment}>Cancel</button>
                                        <button type="button" className="text-[11px] font-medium text-txt-black hover:underline disabled:opacity-60" disabled={commentActionBusyId === String(r._id)} onClick={() => saveEditComment(r._id)}>{commentActionBusyId === String(r._id) ? "Saving..." : "Save"}</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-txt-dark break-words">{r.content}</span>
                                  )}
                                </div>
                                <div className="mt-1 flex items-center gap-3 text-[11px] text-txt-gray">
                                  <button
                                    type="button"
                                    onClick={() => toggleCommentLike(r._id)}
                                    className={`flex items-center gap-1 hover:text-txt-black transition ${r.userLiked ? "text-brand-accent font-medium" : ""}`}
                                    aria-pressed={!!r.userLiked}
                                    aria-label={r.userLiked ? "Unlike reply" : "Like reply"}
                                  >
                                    <span>♥</span>
                                    <span>{r.likesCount || 0}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { setReplyTo(c); setCommentText(`@${r.user?.username || "user"} `); }}
                                    className="hover:text-txt-black"
                                  >
                                    Reply
                                  </button>
                                  {isReplyOwner && !isEditingReply && (
                                    <>
                                      <button type="button" onClick={() => startEditComment(r)} className="hover:text-txt-black">Edit</button>
                                      <button type="button" onClick={() => deleteCommentItem(r._id, c._id)} className="hover:text-red-600" disabled={commentActionBusyId === String(r._id)}>Delete</button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {replyTo && (
            <div className="text-xs text-txt-gray flex items-center justify-between gap-2 bg-txt-light/40 px-3 py-2 rounded">
              <span>Replying to <span className="font-medium text-txt-black">{replyTo.user?.displayName || replyTo.user?.username || "User"}</span></span>
              <button type="button" onClick={() => setReplyTo(null)} className="text-txt-gray hover:text-txt-black">Cancel</button>
            </div>
          )}

          <form onSubmit={submitComment} className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={replyTo ? `Reply to ${replyTo.user?.username || "user"}...` : "Write a comment..."}
              className="input flex-1"
              maxLength={280}
            />
            <button
              type="submit"
              disabled={commentBusy || !commentText.trim()}
              className="btn-primary"
            >
              {commentBusy ? "..." : (replyTo ? "Reply" : "Comment")}
            </button>
          </form>
        </div>
      )}

      {shareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => { setShareOpen(false); setShareSizeMenuOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-label="Share post"
        >
          <div
            className="bg-white w-full sm:max-w-lg max-h-[92vh] overflow-visible rounded-t-2xl sm:rounded-xl border border-txt-light shadow-txt-lg flex flex-col"
            onClick={(e) => { e.stopPropagation(); setShareSizeMenuOpen(false); }}
          >
            <div className="sticky top-0 bg-white border-b border-txt-light px-4 py-3 flex items-center justify-between z-10 rounded-t-2xl sm:rounded-t-xl">
              <h3 className="text-base font-semibold text-txt-black">Share post</h3>
              <div className="flex items-center gap-1">
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setShareSizeMenuOpen((v) => !v); }}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-txt-light text-txt-gray"
                    aria-label="Image size options"
                    aria-haspopup="menu"
                    aria-expanded={shareSizeMenuOpen}
                    title={`Image size: ${shareAspect}`}
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="5" cy="12" r="1.8" />
                      <circle cx="12" cy="12" r="1.8" />
                      <circle cx="19" cy="12" r="1.8" />
                    </svg>
                  </button>
                  {shareSizeMenuOpen && (
                    <div className="absolute right-0 mt-1 w-28 bg-white border border-txt-light rounded-lg shadow-txt z-20 py-1">
                      {["1:1", "3:4", "9:16"].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => { setShareAspect(ratio); setShareSizeMenuOpen(false); }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-txt-light/60 ${shareAspect === ratio ? "text-txt-black font-semibold" : "text-txt-gray"}`}
                        >
                          {ratio}{shareAspect === ratio ? " ✓" : ""}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => { setShareOpen(false); setShareSizeMenuOpen(false); }}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-txt-light text-txt-gray"
                  aria-label="Close share modal"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="p-4 pb-24 sm:pb-4 space-y-4 overflow-y-auto">
              {/* Preview */}
              <div className="border border-txt-light rounded-xl p-4 bg-white">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden flex-shrink-0 border border-txt-light">
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.displayName || user.username} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-txt-dark font-semibold">
                        {(user.displayName || user.username || "U").charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-txt-black text-sm">{user.displayName || user.username || "User"}</span>
                      <span className="text-xs text-txt-gray">@{user.username || "user"}</span>
                      {time && <span className="text-xs text-txt-gray">· {time}</span>}
                    </div>
                    <div className="mt-2 text-sm text-txt-dark whitespace-pre-wrap break-words">
                      {post.content || ""}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={shareToInstagram} disabled={instagramBusy} className="btn-outline text-sm py-2 disabled:opacity-60">
                  {instagramBusy ? "Preparing..." : "Instagram"}
                </button>
                <button type="button" onClick={saveAsPicture} disabled={savingImage} className="btn-outline text-sm py-2 disabled:opacity-60">
                  {savingImage ? "Saving..." : "Save as picture"}
                </button>
                <button type="button" onClick={shareToFacebook} className="btn-primary text-sm py-2">
                  Share to Facebook
                </button>
                <button type="button" onClick={nativeShare} className="btn-outline text-sm py-2">
                  More options
                </button>
              </div>

              <FeedAdCard slotKey={`share-${post?._id || "post"}`} />
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => { if (!editBusy && !commentActionBusyId) setConfirmAction(null); }}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete"
        >
          <div className="bg-white w-full max-w-sm rounded-xl border border-txt-light shadow-txt-lg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v5M14 11v5" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-txt-black">
                  {confirmAction.type === "post" ? "Delete post?" : "Delete comment?"}
                </h3>
                <p className="text-sm text-txt-gray mt-1">
                  {confirmAction.type === "post"
                    ? "This post will be deleted. This action can’t be undone."
                    : "This comment will be deleted. This action can’t be undone."}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                className="btn-secondary text-sm py-2 px-4"
                onClick={() => setConfirmAction(null)}
                disabled={!!editBusy || !!commentActionBusyId}
              >
                Cancel
              </button>
              <button
                type="button"
                className="text-sm py-2 px-4 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                disabled={!!editBusy || !!commentActionBusyId}
                onClick={() => {
                  if (confirmAction.type === "post") confirmDeletePost();
                  else confirmDeleteComment(confirmAction.id, confirmAction.parentId || null);
                }}
              >
                {(editBusy || commentActionBusyId) ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {boostOpen && showBoostAction && isOwnPost && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBoostOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Boost post"
        >
          <div
            className="bg-white w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-txt-light shadow-txt-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-txt-light px-4 py-3 flex items-center justify-between z-10 rounded-t-2xl sm:rounded-t-xl">
              <h3 className="text-base font-semibold text-txt-black">Boost post</h3>
              <button
                type="button"
                onClick={() => setBoostOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-txt-light text-txt-gray"
                aria-label="Close boost modal"
              >
                ×
              </button>
            </div>
            <div className="p-4 [&>div]:!max-w-none [&>div]:!mx-0 [&>div]:!px-0 [&>div]:!py-0">
              <BoostPage initialPostId={post?._id} />
            </div>
          </div>
        </div>
      )}
    </article>
  );
};

export default PostCard;
