import type { GameCategory } from '../game/types';
import type { SlotSymbolId } from '../games/slotDumpsterLogic';

export function BottleCapIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <polygon
        points="18,2 22,6 27,4 28,9 33,10 31,15 34,19 30,23 31,28 26,29 24,34 19,32 15,34 12,29 7,28 8,23 4,19 7,15 5,10 10,9 11,4 16,6"
        fill="#F59E0B"
        stroke="#140F1D"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="9.5" fill="#FEF08A" stroke="#140F1D" strokeWidth="2" />
      <circle cx="16.5" cy="16.5" r="2.5" fill="#D97706" />
    </svg>
  );
}

export function TitleEmblemSVG() {
  return (
    <svg viewBox="0 -12 520 202" className="w-full max-w-[480px] h-auto" role="img" aria-label="Trash Cash Casino emblem">
      {/* Backing neon cardboard plaque */}
      <rect
        x="14"
        y="16"
        width="492"
        height="158"
        rx="28"
        fill="#1E1633"
        stroke="#140F1D"
        strokeWidth="7"
      />
      <rect
        x="26"
        y="28"
        width="468"
        height="134"
        rx="20"
        fill="#2B1E47"
        stroke="#FACC15"
        strokeWidth="4"
        strokeDasharray="12 8"
      />
      {/* Mini raccoon ears peeking on top */}
      <polygon points="88,18 106,-2 132,18" fill="#64748B" stroke="#140F1D" strokeWidth="5" strokeLinejoin="round" />
      <polygon points="432,18 414,-2 388,18" fill="#64748B" stroke="#140F1D" strokeWidth="5" strokeLinejoin="round" />
      {/* Bold Cartoon Title */}
      <text
        x="260"
        y="86"
        textAnchor="middle"
        fill="#FEF08A"
        stroke="#140F1D"
        strokeWidth="10"
        paintOrder="stroke fill"
        fontFamily="Fredoka, sans-serif"
        fontWeight="700"
        fontSize="50"
        letterSpacing="1.5"
      >
        TRASH CASH
      </text>
      <text
        x="260"
        y="142"
        textAnchor="middle"
        fill="#4ADE80"
        stroke="#140F1D"
        strokeWidth="9"
        paintOrder="stroke fill"
        fontFamily="Fredoka, sans-serif"
        fontWeight="700"
        fontSize="44"
        letterSpacing="4"
      >
        CASINO
      </text>
    </svg>
  );
}

export function SlotSymbolSVG({ id, className = 'w-9 h-9' }: { id: SlotSymbolId; className?: string }) {
  switch (id) {
    case 'tin_can':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="11" y="9" width="26" height="31" rx="5" fill="#94A3B8" stroke="#140F1D" strokeWidth="3" />
          <rect x="11" y="18" width="26" height="13" fill="#EF4444" stroke="#140F1D" strokeWidth="2.5" />
          <ellipse cx="24" cy="10" rx="13" ry="4" fill="#E2E8F0" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'fishbone':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="10" y="21" width="26" height="6" rx="3" fill="#E2E8F0" stroke="#140F1D" strokeWidth="2.5" />
          <polygon points="6,24 15,14 15,34" fill="#E2E8F0" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="34,24 42,15 42,33" fill="#E2E8F0" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="20" y1="14" x2="20" y2="34" stroke="#140F1D" strokeWidth="3" strokeLinecap="round" />
          <line x1="27" y1="14" x2="27" y2="34" stroke="#140F1D" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M24 8 L28 12 L40 34 L31 38 L24 26 L17 38 L8 34 L20 12 Z"
            fill="#FACC15"
            stroke="#140F1D"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="21" y="5" width="6" height="6" rx="2" fill="#78350F" stroke="#140F1D" strokeWidth="2.5" />
        </svg>
      );
    case 'pizza':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <polygon points="9,15 39,15 24,41" fill="#FDE047" stroke="#140F1D" strokeWidth="3" strokeLinejoin="round" />
          <rect x="7" y="9" width="34" height="8" rx="4" fill="#D97706" stroke="#140F1D" strokeWidth="2.5" />
          <circle cx="20" cy="22" r="3" fill="#EF4444" stroke="#140F1D" strokeWidth="1.5" />
          <circle cx="28" cy="23" r="2.8" fill="#EF4444" stroke="#140F1D" strokeWidth="1.5" />
          <circle cx="24" cy="31" r="2.8" fill="#EF4444" stroke="#140F1D" strokeWidth="1.5" />
        </svg>
      );
    case 'soda_cap':
      return <BottleCapIcon className={className} />;
    case 'diamond_bag':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="10" y="16" width="28" height="24" rx="10" fill="#38BDF8" stroke="#140F1D" strokeWidth="3" />
          <polygon points="24,18 14,7 22,10" fill="#38BDF8" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="24,18 34,7 26,10" fill="#38BDF8" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="18" y="14" width="12" height="4" rx="2" fill="#FACC15" stroke="#140F1D" strokeWidth="2" />
          <polygon points="24,22 18,28 24,35 30,28" fill="#E0F2FE" />
        </svg>
      );
    case 'lucky_raccoon':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="25" r="16" fill="#F472B6" stroke="#140F1D" strokeWidth="3" />
          <polygon points="10,16 14,5 21,11" fill="#64748B" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="38,16 34,5 27,11" fill="#64748B" stroke="#140F1D" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon
            points="15,16 34,16 34,21 23,37 17,37 27,21 15,21"
            fill="#FACC15"
            stroke="#140F1D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function CategoryIconSVG({ category, className = 'w-5 h-5' }: { category: GameCategory; className?: string }) {
  switch (category) {
    case 'machines':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="4" fill="#FACC15" stroke="#140F1D" strokeWidth="2.2" />
          <rect x="7" y="8" width="4" height="8" rx="1" fill="#140F1D" />
          <rect x="13" y="8" width="4" height="8" rx="1" fill="#140F1D" />
        </svg>
      );
    case 'races':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 19V5l12 2-3 4 3 4-12 2" fill="#4ADE80" stroke="#140F1D" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'cards':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="5" y="3" width="14" height="18" rx="3" fill="#F8FAFC" stroke="#140F1D" strokeWidth="2.2" />
          <path d="M12 8l3 4-3 4-3-4z" fill="#EF4444" />
        </svg>
      );
    case 'table':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="4" fill="#38BDF8" stroke="#140F1D" strokeWidth="2.2" />
          <circle cx="9" cy="9" r="1.7" fill="#140F1D" />
          <circle cx="15" cy="15" r="1.7" fill="#140F1D" />
        </svg>
      );
    case 'risk':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="13,2 5,14 12,14 11,22 19,10 12,10" fill="#F472B6" stroke="#140F1D" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
  }
}
