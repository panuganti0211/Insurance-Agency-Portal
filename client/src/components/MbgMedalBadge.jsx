import React, { useId } from 'react';

export default function MbgMedalBadge({
  title = 'MBG Qualified',
  size = 'md',
}) {
  const uid = useId().replace(/:/g, '');
  const dims =
    size === 'sm' ? { width: 28, height: 32 } : { width: 36, height: 42 };

  return (
    <span
      className={`mbg-medal-badge mbg-medal-${size}`}
      title={title}
      aria-label={title}
      role="img"
    >
      <svg
        width={dims.width}
        height={dims.height}
        viewBox="0 0 64 74"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={`goldOuter-${uid}`}
            x1="10"
            y1="4"
            x2="54"
            y2="54"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFF2A6" />
            <stop offset="35%" stopColor="#E6B83B" />
            <stop offset="70%" stopColor="#B87A14" />
            <stop offset="100%" stopColor="#F5D36A" />
          </linearGradient>
          <radialGradient
            id={`goldFace-${uid}`}
            cx="50%"
            cy="38%"
            r="60%"
          >
            <stop offset="0%" stopColor="#FFF7C8" />
            <stop offset="55%" stopColor="#F0C24B" />
            <stop offset="100%" stopColor="#C98A1B" />
          </radialGradient>
          <linearGradient
            id={`ribbonRed-${uid}`}
            x1="0"
            y1="42"
            x2="0"
            y2="72"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="60%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
        </defs>

        {/* Left & Right Swallowtail Ribbons with Gold Trim */}
        <path
          d="M21 44L11 71L20 65.5L26.5 72L32 47Z"
          fill={`url(#ribbonRed-${uid})`}
          stroke="#F5D061"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M43 44L53 71L44 65.5L37.5 72L32 47Z"
          fill={`url(#ribbonRed-${uid})`}
          stroke="#F5D061"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Inner gold stripes on ribbons */}
        <path d="M22.5 47L14.5 68.5" stroke="#FDE08D" strokeWidth="1.1" />
        <path d="M41.5 47L49.5 68.5" stroke="#FDE08D" strokeWidth="1.1" />

        {/* Outer Gold Coin Medallion */}
        <circle
          cx="32"
          cy="28"
          r="24"
          fill={`url(#goldOuter-${uid})`}
          stroke="#925F0B"
          strokeWidth="1.4"
        />
        <circle
          cx="32"
          cy="28"
          r="21.5"
          fill="none"
          stroke="#FFF6C4"
          strokeWidth="1.2"
          strokeDasharray="1.8 1.8"
        />
        <circle
          cx="32"
          cy="28"
          r="19"
          fill={`url(#goldFace-${uid})`}
          stroke="#A66E12"
          strokeWidth="1"
        />

        {/* Laurel Wreath Leaves */}
        <g stroke="#925F0B" strokeWidth="0.7" fill="#D99B26">
          <ellipse cx="17.5" cy="24" rx="2.6" ry="1.3" transform="rotate(-55 17.5 24)" />
          <ellipse cx="16.5" cy="28.5" rx="2.6" ry="1.3" transform="rotate(-80 16.5 28.5)" />
          <ellipse cx="17.5" cy="33" rx="2.6" ry="1.3" transform="rotate(-110 17.5 33)" />
          <ellipse cx="20.5" cy="37" rx="2.6" ry="1.3" transform="rotate(-135 20.5 37)" />
          <ellipse cx="24.5" cy="39.8" rx="2.5" ry="1.25" transform="rotate(-155 24.5 39.8)" />
          <ellipse cx="20" cy="19.8" rx="2.5" ry="1.25" transform="rotate(-35 20 19.8)" />

          <ellipse cx="46.5" cy="24" rx="2.6" ry="1.3" transform="rotate(55 46.5 24)" />
          <ellipse cx="47.5" cy="28.5" rx="2.6" ry="1.3" transform="rotate(80 47.5 28.5)" />
          <ellipse cx="46.5" cy="33" rx="2.6" ry="1.3" transform="rotate(110 46.5 33)" />
          <ellipse cx="43.5" cy="37" rx="2.6" ry="1.3" transform="rotate(135 43.5 37)" />
          <ellipse cx="39.5" cy="39.8" rx="2.5" ry="1.25" transform="rotate(155 39.5 39.8)" />
          <ellipse cx="44" cy="19.8" rx="2.5" ry="1.25" transform="rotate(35 44 19.8)" />
        </g>

        {/* Bottom Wreath Clasp */}
        <rect x="30" y="38.5" width="1.6" height="3.8" rx="0.8" fill="#B87A14" />
        <rect x="32.4" y="38.5" width="1.6" height="3.8" rx="0.8" fill="#B87A14" />

        {/* Clean Single-Layer Crisp MBG Text with Light Gold Halo */}
        <text
          x="32"
          y="32.5"
          textAnchor="middle"
          fill="#6B3410"
          stroke="#FFF7CC"
          strokeWidth="1.4"
          paintOrder="stroke"
          fontSize="13.5"
          fontWeight="900"
          fontFamily="Arial, Helvetica, sans-serif"
          letterSpacing="0.3"
        >
          MBG
        </text>
      </svg>
    </span>
  );
}
