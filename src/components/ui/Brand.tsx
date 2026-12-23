import Image from "next/image";

/** Official wordmark. Brand rules: never distort, shadow, rotate or recolour; keep 1D clear space; ≥ 96px wide. */
export function Wordmark({ width = 112, variant = "dark" }: { width?: number; variant?: "dark" | "light" }) {
  return (
    <Image
      src={variant === "dark" ? "/brand/my-rafiqi-dark.png" : "/brand/my-rafiqi-light.png"}
      alt="My Rafiqi"
      width={width}
      height={Math.round((width * 285) / 707)}
      priority
    />
  );
}

/** The two circles: teal = the person arriving, amber = the person welcoming. Never the same colour twice. */
export function Dots({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size / 2} viewBox="0 0 44 22" aria-hidden="true" className={className}>
      <circle cx="11" cy="11" r="11" fill="#007A78" />
      <circle cx="33" cy="11" r="11" fill="#FFB64A" />
    </svg>
  );
}

/** Animated version for the welcome screen: the circles slide together and touch (brand signature). */
export function DotsJoin({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size / 2} viewBox="0 0 44 22" aria-hidden="true" className="overflow-visible">
      <circle cx="11" cy="11" r="11" fill="#007A78" style={{ animation: "join-left 700ms ease-in-out both" }} />
      <circle cx="33" cy="11" r="11" fill="#FFB64A" style={{ animation: "join-right 700ms ease-in-out both" }} />
    </svg>
  );
}
