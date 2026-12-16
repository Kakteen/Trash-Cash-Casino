import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  BET_PERCENT_PRESETS,
  computeAllInBet,
  computeBetPercent,
  computePercentBet,
  isAllInWager,
} from '../game/progression';
import { casinoStore } from '../game/store';
import { BottleCapIcon } from './CartoonIcons';

interface BetSelectorProps {
  caps: number;
  bet: number;
  onChangeBet: (nextBet: number) => void;
  disabled?: boolean;
  percentPresets?: readonly number[];
  compact?: boolean;
}

export function BetSelector({
  caps,
  bet,
  onChangeBet,
  disabled = false,
  percentPresets = BET_PERCENT_PRESETS,
  compact = false,
}: BetSelectorProps) {
  const safeCaps = Math.max(0, Math.floor(caps));
  const allInAmount = computeAllInBet(safeCaps);
  const allInSelected = isAllInWager(bet, safeCaps);

  const [sliderPct, setSliderPct] = useState<number>(() =>
    Math.max(1, computeBetPercent(bet, safeCaps) || 10),
  );
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const [isEditingCaps, setIsEditingCaps] = useState(false);
  const [capsInput, setCapsInput] = useState<string>(() => String(Math.max(0, Math.round(bet))));

  useEffect(() => {
    if (safeCaps <= 0) {
      setSliderPct(0);
      return;
    }
    if (computePercentBet(sliderPct, safeCaps) !== Math.round(bet)) {
      setSliderPct(Math.max(1, computeBetPercent(bet, safeCaps)));
    }
    if (activePreset !== null && computePercentBet(activePreset, safeCaps) !== Math.round(bet)) {
      setActivePreset(null);
    }
  }, [bet, safeCaps, sliderPct, activePreset]);

  useEffect(() => {
    if (!isEditingCaps) {
      setCapsInput(String(Math.max(0, Math.round(bet))));
    }
  }, [bet, isEditingCaps]);

  const applyBet = (nextAmount: number) => {
    if (disabled || safeCaps <= 0) return;
    const clamped = Math.max(1, Math.min(safeCaps, Math.round(nextAmount)));
    setActivePreset(null);
    setSliderPct(Math.max(1, computeBetPercent(clamped, safeCaps)));
    onChangeBet(clamped);
  };

  const handlePresetClick = (pct: number) => {
    if (disabled || safeCaps <= 0) return;
    soundEngine.playClick();
    setActivePreset(pct);
    setSliderPct(pct);
    onChangeBet(computePercentBet(pct, safeCaps));
  };

  const handleAllIn = () => {
    if (disabled || allInAmount <= 0) return;
    setActivePreset(null);
    setSliderPct(100);
    onChangeBet(allInAmount);
    casinoStore.triggerAllIn(allInAmount);
  };

  const handleSliderChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (disabled || safeCaps <= 0) return;
    const pct = Math.max(1, Math.min(100, Number(e.target.value) || 1));
    setActivePreset(null);
    setSliderPct(pct);
    onChangeBet(computePercentBet(pct, safeCaps));
  };

  const handleCapsInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
    if (digitsOnly === '') {
      setCapsInput('');
      return;
    }
    const parsed = Number.parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed)) return;

    if (safeCaps <= 0) {
      setCapsInput('0');
      return;
    }

    const clamped = Math.min(safeCaps, parsed);
    setCapsInput(String(clamped));
    if (clamped >= 1) {
      setActivePreset(null);
      setSliderPct(Math.max(1, computeBetPercent(clamped, safeCaps)));
      onChangeBet(clamped);
    }
  };

  const commitCapsInput = () => {
    setIsEditingCaps(false);
    if (safeCaps <= 0) {
      setCapsInput('0');
      return;
    }
    const parsed = Number.parseInt(capsInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      const fallback = Math.max(1, Math.min(safeCaps, Math.round(bet) || 1));
      setCapsInput(String(fallback));
      onChangeBet(fallback);
      return;
    }
    const clamped = Math.max(1, Math.min(safeCaps, parsed));
    setCapsInput(String(clamped));
    setActivePreset(null);
    setSliderPct(Math.max(1, computeBetPercent(clamped, safeCaps)));
    onChangeBet(clamped);
  };

  const handleCapsKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitCapsInput();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsEditingCaps(false);
      setCapsInput(String(Math.max(0, Math.round(bet))));
      e.currentTarget.blur();
    }
  };

  const fillPct = safeCaps > 0 ? Math.max(0, Math.min(100, sliderPct)) : 0;
  const sliderTrackBackground = `linear-gradient(to right, ${
    allInSelected ? '#FB7185' : '#FACC15'
  } 0%, ${allInSelected ? '#FB7185' : '#FACC15'} ${fillPct}%, #1E293B ${fillPct}%, #1E293B 100%)`;

  return (
    <div
      className={`${
        compact ? 'flex flex-col gap-1.5 w-full' : 'cartoon-card rounded-2xl px-3.5 py-2.5 flex flex-col gap-2'
      } ${!compact && allInSelected ? 'ring-2 ring-rose-400' : ''}`}
    >
      {/* Top Row: Current Bet Summary + Percentage Presets + All In */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
          <BottleCapIcon className="w-4 h-4 shrink-0" />
          <span>Wager:</span>
          <span className="font-mono-num text-amber-300 text-sm">
            {bet.toLocaleString()} Caps
          </span>
          <span className="font-mono-num text-[11px] font-bold text-slate-400">
            ({fillPct}%)
          </span>
          {allInSelected && (
            <span className="text-rose-400 text-[11px] font-extrabold uppercase tracking-wider">
              · ALL IN
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {percentPresets.map((pct) => {
            const pctCaps = computePercentBet(pct, safeCaps);
            const active =
              !allInSelected &&
              (activePreset === pct ||
                (activePreset === null && pctCaps === Math.round(bet) && sliderPct === pct));
            const btnDisabled = disabled || safeCaps <= 0;
            return (
              <button
                key={pct}
                type="button"
                disabled={btnDisabled}
                onClick={() => handlePresetClick(pct)}
                aria-label={`Bet ${pct}% (${pctCaps.toLocaleString()} Caps)`}
                title={`${pct}% = ${pctCaps.toLocaleString()} Caps`}
                className={`cartoon-btn rounded-xl px-2.5 py-1 min-h-[40px] font-mono-num text-xs font-bold ${
                  active
                    ? 'bg-amber-400 text-[#140F1D]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100 disabled:opacity-45'
                }`}
              >
                {pct}%
              </button>
            );
          })}

          <button
            type="button"
            disabled={disabled || allInAmount <= 0}
            onClick={handleAllIn}
            aria-label={`Go All In with ${allInAmount} Bottle Caps`}
            className={`cartoon-btn rounded-xl px-3 py-1 min-h-[40px] text-xs font-extrabold uppercase flex items-center gap-1 whitespace-nowrap ${
              allInSelected
                ? 'bg-gradient-to-r from-rose-500 to-amber-400 text-[#140F1D] ring-2 ring-yellow-200'
                : 'bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-45'
            }`}
          >
            <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>All In</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Percentage Slider + Quick Halve/Double + Direct Caps Input */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[140px]">
          <input
            type="range"
            min={1}
            max={100}
            step={1}
            disabled={disabled || safeCaps <= 0}
            value={fillPct || 1}
            onChange={handleSliderChange}
            onPointerUp={(e) => e.currentTarget.blur()}
            aria-label="Bet percentage of bankroll"
            style={{ background: sliderTrackBackground }}
            className="alley-slider flex-1 min-w-[90px]"
          />
          <span className="font-mono-num text-xs font-extrabold text-amber-300 min-w-[40px] text-right shrink-0">
            {fillPct}%
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={disabled || safeCaps <= 0 || bet <= 1}
            onClick={() => {
              soundEngine.playClick();
              applyBet(Math.floor(bet / 2));
            }}
            aria-label="Halve bet"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl px-2.5 py-1 min-h-[40px] font-mono-num text-xs font-bold"
          >
            1/2x
          </button>
          <button
            type="button"
            disabled={disabled || safeCaps <= 0 || bet >= safeCaps}
            onClick={() => {
              soundEngine.playClick();
              applyBet(bet * 2);
            }}
            aria-label="Double bet"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl px-2.5 py-1 min-h-[40px] font-mono-num text-xs font-bold"
          >
            2x
          </button>

          <label className="flex items-center gap-1.5 bg-slate-900 border-2 border-[#140F1D] rounded-xl px-2.5 py-1 min-h-[40px] focus-within:ring-2 focus-within:ring-amber-400 shrink-0">
            <BottleCapIcon className="w-3.5 h-3.5 shrink-0" />
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              disabled={disabled || safeCaps <= 0}
              value={capsInput}
              onFocus={(e) => {
                setIsEditingCaps(true);
                e.currentTarget.select();
              }}
              onChange={handleCapsInputChange}
              onBlur={commitCapsInput}
              onKeyDown={handleCapsKeyDown}
              aria-label="Bet amount in Bottle Caps"
              className="w-14 sm:w-20 bg-transparent text-amber-300 font-mono-num text-xs sm:text-sm font-bold text-right focus:outline-none disabled:opacity-50"
            />
            <span className="text-[11px] font-bold text-slate-400 select-none">Caps</span>
          </label>
        </div>
      </div>
    </div>
  );
}
