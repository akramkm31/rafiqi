import Image from "next/image";

/** Official logo: the "r" icon with the name beside it. Never distort, rotate or recolour it.
    The image is silent: the name is real text, so screen readers say it once.
    On very narrow phones a header shows the icon alone; `crowded` headers (more buttons) do so earlier. */
export function Wordmark({ width = 112, variant = "dark", crowded = false }: { width?: number; variant?: "dark" | "light"; crowded?: boolean }) {
  const icon = Math.round(width * 0.34);
  return (
    <span
      dir="ltr"
      className="font-display inline-flex items-center whitespace-nowrap font-semibold leading-none"
      style={{ gap: Math.round(icon * 0.22), fontSize: `${(icon * 0.56) / 16}rem`, color: variant === "dark" ? "#011E39" : "#fff" }}
    >
      <Image src="/brand/my-rafiqi-icon.png" alt="" width={icon} height={icon} priority />
      <span className={variant === "light" ? undefined : crowded ? "max-[389px]:sr-only" : "max-[359px]:sr-only"}>My Rafiqi</span>
    </span>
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
