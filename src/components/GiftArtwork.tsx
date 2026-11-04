import React from 'react';
import { GiftStyleId } from '../utils/shareParams';

export const WaxEnvelopeSvg: React.FC<{ isOpening: boolean }> = ({ isOpening }) => (
  <svg
    viewBox="0 0 180 132"
    className={`envelope-svg ${isOpening ? 'envelope-opening' : ''}`}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="envBody" x1="0" y1="0" x2="180" y2="132" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1e293b" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      <linearGradient id="envFlap" x1="90" y1="12" x2="90" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="100%" stopColor="#1e293b" />
      </linearGradient>
      <radialGradient id="waxGold" cx="50%" cy="40%" r="55%">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </radialGradient>
    </defs>

    {/* Soft outer glow */}
    <rect
      x="14"
      y="22"
      width="152"
      height="98"
      rx="12"
      fill="url(#envBody)"
      stroke="rgba(253, 230, 138, 0.45)"
      strokeWidth="1.5"
    />

    {/* Inner letter peeking out */}
    <rect
      x="28"
      y="16"
      width="124"
      height="76"
      rx="6"
      fill="#fffbeb"
      opacity="0.92"
      className="envelope-letter"
    />
    <line x1="46" y1="34" x2="112" y2="34" stroke="#d97706" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    <line x1="46" y1="46" x2="134" y2="46" stroke="#92400e" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />

    {/* Bottom & side folds */}
    <path
      d="M15 116 L90 68 L165 116"
      fill="#1e293b"
      stroke="rgba(253, 230, 138, 0.3)"
      strokeWidth="1.2"
    />

    {/* Top Flap */}
    <path
      d="M15 24 L90 78 L165 24 Z"
      fill="url(#envFlap)"
      stroke="rgba(253, 230, 138, 0.5)"
      strokeWidth="1.4"
      className="envelope-flap"
    />

    {/* Wax Seal with Snowflake */}
    <g className="wax-seal-group">
      <circle cx="90" cy="74" r="19" fill="url(#waxGold)" />
      <circle cx="90" cy="74" r="15" stroke="#fef3c7" strokeWidth="0.9" strokeDasharray="2 2" />
      {/* Mini snowflake emblem */}
      <path
        d="M90 64 V84 M80 74 H100 M83 67 L97 81 M97 67 L83 81"
        stroke="#fffbeb"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export const SurpriseIllustration: React.FC<{ styleId: GiftStyleId }> = ({ styleId }) => {
  if (styleId === 'stove') {
    return (
      <svg viewBox="0 0 140 120" className="surprise-art-svg" fill="none">
        <defs>
          <radialGradient id="stoveGlow" cx="50%" cy="60%" r="50%">
            <stop offset="0%" stopColor="rgba(251, 191, 36, 0.55)" />
            <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
          </radialGradient>
        </defs>
        <circle cx="70" cy="68" r="54" fill="url(#stoveGlow)" />
        {/* Steam wisps */}
        <path
          d="M58 34 C54 26, 64 22, 60 14"
          stroke="#fde68a"
          strokeWidth="2"
          strokeLinecap="round"
          className="steam-line steam-1"
        />
        <path
          d="M74 30 C70 22, 80 18, 76 10"
          stroke="#fde68a"
          strokeWidth="2"
          strokeLinecap="round"
          className="steam-line steam-2"
        />
        {/* Teapot / Warm Cup */}
        <rect x="46" y="42" width="48" height="28" rx="10" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
        <path d="M94 48 C104 48, 104 62, 94 62" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
        {/* Red clay stove base */}
        <path d="M36 72 H104 L94 104 H46 Z" fill="#b45309" stroke="#fde68a" strokeWidth="1.6" />
        {/* Glowing charcoal window */}
        <rect x="55" y="81" width="30" height="14" rx="5" fill="#fef08a" />
        <circle cx="64" cy="88" r="3.5" fill="#ef4444" />
        <circle cx="76" cy="88" r="3.5" fill="#f97316" />
      </svg>
    );
  }

  if (styleId === 'globe') {
    return (
      <svg viewBox="0 0 140 120" className="surprise-art-svg" fill="none">
        <defs>
          <radialGradient id="globeGlass" cx="45%" cy="38%" r="55%">
            <stop offset="0%" stopColor="rgba(186, 230, 253, 0.45)" />
            <stop offset="70%" stopColor="rgba(56, 189, 248, 0.18)" />
            <stop offset="100%" stopColor="rgba(255, 255, 255, 0.35)" />
          </radialGradient>
        </defs>
        <circle cx="70" cy="56" r="40" fill="url(#globeGlass)" stroke="#bae6fd" strokeWidth="2" />
        {/* Little warm cottage inside globe */}
        <path d="M54 68 L70 52 L86 68 V82 H54 Z" fill="#334155" stroke="#fde68a" strokeWidth="1.4" />
        <rect x="65" y="66" width="10" height="10" rx="2" fill="#fde047" />
        {/* Snowflakes inside globe */}
        <circle cx="56" cy="44" r="2.2" fill="#ffffff" />
        <circle cx="82" cy="42" r="2.5" fill="#ffffff" />
        <circle cx="70" cy="34" r="1.8" fill="#fde68a" />
        {/* Wooden base */}
        <path d="M42 88 H98 L104 104 H36 Z" fill="#78350f" stroke="#fbbf24" strokeWidth="1.6" />
        <rect x="56" y="93" width="28" height="6" rx="3" fill="#fde68a" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 140 120" className="surprise-art-svg" fill="none">
      {/* Omamori / Lidong Fortune Amulet */}
      <path
        d="M52 24 L70 14 L88 24 L94 36 V98 C94 102, 90 106, 86 106 H54 C50 106, 46 102, 46 98 V36 Z"
        fill="#be123c"
        stroke="#fde68a"
        strokeWidth="2"
      />
      {/* Gold brocade border */}
      <rect x="56" y="40" width="28" height="54" rx="4" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.5" />
      {/* Decorative knot */}
      <circle cx="70" cy="26" r="5" fill="#fbbf24" />
      <path d="M62 28 C54 32, 54 38, 60 40 M78 28 C86 32, 86 38, 80 40" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
      {/* Vertical Calligraphy Seal Text */}
      <text x="70" y="62" textAnchor="middle" fill="#b91c1c" fontSize="13" fontWeight="bold">
        立冬
      </text>
      <text x="70" y="82" textAnchor="middle" fill="#d97706" fontSize="12" fontWeight="bold">
        大吉
      </text>
    </svg>
  );
};
