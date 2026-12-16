/** Hand-drawn hero illustration: a phone showing the app, a welcoming companion and an arrival path. Brand colours only. */
export function HeroArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 600" className={className} role="img" aria-hidden="true" focusable="false">
      <defs>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#14272A" floodOpacity="0.16" />
        </filter>
        <path id="star" d="M0 -13 L4 -4 L13 0 L4 4 L0 13 L-4 4 L-13 0 L-4 -4 Z" />
      </defs>

      {/* soft background shape and horseshoe arch (nod to Algerian architecture) */}
      <path d="M58 300C40 160 170 40 300 58c150 20 230 142 200 272-30 140-160 226-290 190C112 490 74 400 58 300Z" fill="#D8F1EF" />
      <path d="M118 548V312a162 162 0 0 1 324 0v236" fill="none" stroke="#A9E0DD" strokeWidth="14" strokeLinecap="round" />
      <path d="M142 548V316a138 138 0 0 1 276 0v232" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" />

      {/* zellige stars */}
      <use href="#star" x="96" y="120" fill="#FFB64A" />
      <use href="#star" x="478" y="96" fill="#007A78" opacity=".85" />
      <use href="#star" x="500" y="470" fill="#FFB64A" opacity=".9" />
      <use href="#star" x="64" y="470" fill="#007A78" opacity=".6" />

      {/* arrival path ending on a pin */}
      <path d="M70 250C40 200 90 150 140 168" fill="none" stroke="#14272A" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
      <g transform="translate(140 168)">
        <path d="M0 0c-9-13-15-19-15-28a15 15 0 1 1 30 0c0 9-6 15-15 28z" fill="#007A78" />
        <circle cx="0" cy="-28" r="5.5" fill="#fff" />
      </g>

      {/* phone */}
      <g filter="url(#soft)">
        <rect x="170" y="66" width="224" height="450" rx="38" fill="#14272A" />
        <rect x="181" y="78" width="202" height="426" rx="29" fill="#fff" />
        <rect x="246" y="86" width="72" height="10" rx="5" fill="#14272A" />
      </g>
      <rect x="196" y="112" width="86" height="10" rx="5" fill="#14272A" />
      <rect x="196" y="130" width="120" height="8" rx="4" fill="#A9B8BA" />
      <circle cx="358" cy="122" r="12" fill="#D8F1EF" />
      <circle cx="353" cy="122" r="6" fill="#007A78" />
      <circle cx="363" cy="122" r="6" fill="#FFB64A" />

      {/* "next step" card */}
      <rect x="196" y="158" width="172" height="118" rx="22" fill="#007A78" />
      <rect x="212" y="176" width="64" height="8" rx="4" fill="#fff" opacity=".7" />
      <rect x="212" y="194" width="130" height="12" rx="6" fill="#fff" />
      <rect x="212" y="214" width="104" height="8" rx="4" fill="#fff" opacity=".8" />
      <rect x="212" y="240" width="76" height="24" rx="12" fill="#FFB64A" />
      <rect x="224" y="249" width="52" height="6" rx="3" fill="#14272A" />

      {/* list rows */}
      {[298, 346, 394].map((y, i) => (
        <g key={y}>
          <rect x="196" y={y} width="172" height="38" rx="14" fill="#F4F7F7" />
          <circle cx="216" cy={y + 19} r="11" fill={i === 1 ? "#FFF0D6" : "#D8F1EF"} />
          <circle cx="216" cy={y + 19} r="4.5" fill={i === 1 ? "#FFB64A" : "#007A78"} />
          <rect x="236" y={y + 11} width={i === 0 ? 90 : i === 1 ? 72 : 104} height="7" rx="3.5" fill="#14272A" opacity=".75" />
          <rect x="236" y={y + 23} width="56" height="5" rx="2.5" fill="#A9B8BA" />
        </g>
      ))}

      {/* bottom navigation */}
      <rect x="181" y="446" width="202" height="58" rx="0" fill="#fff" />
      <rect x="181" y="446" width="202" height="1.5" fill="#E4EBEC" />
      {[212, 262, 312, 352].map((x, i) => <circle key={x} cx={x} cy="476" r="9" fill={i === 0 ? "#007A78" : "#E4EBEC"} />)}

      {/* floating alert card */}
      <g filter="url(#soft)" transform="translate(338 196)">
        <rect width="188" height="66" rx="20" fill="#fff" />
        <circle cx="34" cy="33" r="17" fill="#FFF0D6" />
        <circle cx="34" cy="33" r="7" fill="none" stroke="#14272A" strokeWidth="3" />
        <path d="M34 28v5l3 2" stroke="#14272A" strokeWidth="3" strokeLinecap="round" fill="none" />
        <rect x="62" y="20" width="96" height="9" rx="4.5" fill="#14272A" opacity=".8" />
        <rect x="62" y="38" width="62" height="7" rx="3.5" fill="#A9B8BA" />
        <rect x="138" y="36" width="30" height="14" rx="7" fill="#B3261E" opacity=".9" />
      </g>

      {/* floating companion card */}
      <g filter="url(#soft)" transform="translate(30 330)">
        <rect width="214" height="82" rx="22" fill="#fff" />
        <circle cx="42" cy="41" r="20" fill="#007A78" />
        <circle cx="72" cy="41" r="20" fill="#FFB64A" />
        <rect x="108" y="26" width="84" height="10" rx="5" fill="#14272A" opacity=".8" />
        <rect x="108" y="46" width="64" height="8" rx="4" fill="#A9B8BA" />
        <circle cx="196" cy="14" r="9" fill="#1B7F4B" />
        <path d="M192 14l3 3 5-6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* big brand dots */}
      <circle cx="446" cy="408" r="30" fill="#007A78" />
      <circle cx="496" cy="408" r="30" fill="#FFB64A" />
    </svg>
  );
}
