import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const FeedAdCard = ({ slotKey }) => {
  const { user } = useAuth();
  const adRef = useRef(null);
  const [adFilled, setAdFilled] = useState(false);
  const countedRef = useRef(false);
  const preview = typeof window !== "undefined" && localStorage.getItem("adsPreviewEnabled") === "true";

  useEffect(() => {
    const el = adRef.current;
    if (!el) return;
    const update = () => {
      const status = el.getAttribute("data-ad-status");
      setAdFilled(status === "filled");
      if (status === "unfilled") {
        el.style.display = "none";
      }
    };

    const observer = new MutationObserver(update);
    observer.observe(el, { attributes: true, attributeFilter: ["data-ad-status", "data-adsbygoogle-status"] });

    try {
      if (!el.getAttribute("data-adsbygoogle-status")) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (_) {
      // AdSense may not be ready in local/dev
    }

    update();
    return () => observer.disconnect();
  }, [slotKey]);

  const showCard = adFilled || preview;

  useEffect(() => {
    // Count platform feed-ad view once when the ad card is shown (real ad or preview display)
    if (!showCard || countedRef.current) return;
    countedRef.current = true;
    const isPreview = !!preview && !adFilled;
    api.post("/ads/platform-view", { slotKey: slotKey || "feed-ad", page: "home-feed", isPreview }).catch(() => {});
  }, [showCard, slotKey, preview, adFilled]);

  return (
    <article
      className="bg-white p-4 flex flex-col gap-2 border-b border-txt-light"
      aria-label="Sponsored ad"
      style={showCard ? undefined : { maxHeight: 0, padding: 0, margin: 0, border: 0, overflow: "hidden" }}
    >
      <header className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-full bg-txt-light text-txt-gray border border-txt-light flex items-center justify-center text-xs font-semibold flex-shrink-0">
          Ad
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-txt-black font-medium text-sm">Sponsored</span>
        </div>
      </header>

      {preview && !adFilled && (
        <div className="rounded-md bg-txt-light/40 px-3 py-4 text-xs text-txt-gray">
          Temporary ads preview — real AdSense will appear here when served.
        </div>
      )}

      <div className="overflow-hidden" style={adFilled ? undefined : { maxHeight: 0, overflow: "hidden" }}>
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: "block", width: "100%", maxWidth: "728px", height: "70px" }}
          data-ad-client="ca-pub-8256852908549486"
          data-ad-slot="2634662223"
        />
      </div>
    </article>
  );
};

export default FeedAdCard;
