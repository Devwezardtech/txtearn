import { forwardRef } from "react";

/**
 * TxtEarn — original brand logo.
 * A speech bubble (text/social) fused with an upward arrow (earn/growth).
 * Not derived from X.com or any third-party trademark.
 */
const LogoMark = forwardRef(({ className = "", size = 32, ...props }, ref) => {
  const sz = size;
  return (
    <svg
      ref={ref}
      width={sz}
      height={sz}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      {/* Speech bubble outer (text/social) */}
      <path
        d="M2 6a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6zM6 10h14v8H6z"
        fill="#0F172A"
      />
      {/* Upward arrow (earn/growth) inside bubble */}
      <path
        d="M16 6v8M16 14l-3-3M16 14l3-3"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

LogoMark.displayName = "LogoMark";

/**
 * Logo — wordmark + mark
 */
export const Logo = ({ className = "", size = 32, withTagline = false }) => {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <div className="flex flex-col leading-tight">
        <span className="font-bold text-txt-black tracking-tight text-sm">TxtEarn</span>
        {withTagline && (
          <span className="text-[10px] text-txt-gray uppercase tracking-wider">
            Share. Connect. Earn.
          </span>
        )}
      </div>
    </div>
  );
};

export default Logo;
