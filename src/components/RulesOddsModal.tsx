import { X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getCapLuckProfile } from '../game/progression';
import { SLOT_PAYLINES, computeSlotOddsReport } from '../games/slotDumpsterLogic';
import { SlotSymbolSVG } from './CartoonIcons';

interface RulesOddsModalProps {
  open: boolean;
  caps: number;
  luckMultiplier?: number;
  onClose: () => void;
}

export function RulesOddsModal({ open, caps, luckMultiplier = 1, onClose }: RulesOddsModalProps) {
  if (!open) return null;
  const report = computeSlotOddsReport(caps, luckMultiplier);
  const luck = getCapLuckProfile(caps, luckMultiplier);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      className="pointer-events-auto fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cartoon-panel rounded-3xl w-full max-w-[740px] max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b-2 border-[#140F1D] flex items-center justify-between gap-4">
          <div>
            <h2 id="rules-modal-title" className="font-display text-2xl font-bold text-amber-300">
              Dumpster Jackpot · Rules &amp; Alley Odds
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              5 Active Paylines · Current RTP ({luck.tierLabel}):{' '}
              <span className="font-mono-num font-bold text-emerald-400">
                {report.theoreticalRtpPercent.toFixed(2)}%
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close Rules and Odds"
            className="cartoon-btn bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl p-2 min-h-[42px] min-w-[42px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="alley-scroll overflow-y-auto p-5 space-y-5 text-sm">
          {/* How to play */}
          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-slate-100">How to Play</h3>
            <p className="text-slate-300 leading-relaxed">
              Pick your Bottle Cap bet and pull the lever (or press{' '}
              <kbd className="bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-xs font-mono-num">
                Space
              </kbd>
              ). All 5 paylines are active on every spin! Match 3 symbols — or 2 adjacent symbols
              on any payline during Hot Hand / Warm Streak — to win Bottle Caps.
              Filling your Frenzy Meter triggers <strong>20 seconds of 2x payouts</strong>!
            </p>
          </section>

          {/* Paylines */}
          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-slate-100">5 Active Paylines</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {SLOT_PAYLINES.map((line) => (
                <div key={line.id} className="cartoon-card rounded-xl p-2.5 flex flex-col items-center gap-1.5">
                  <div className="grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((r) =>
                      [0, 1, 2].map((c) => {
                        const lit = line.rows[c] === r;
                        return (
                          <div
                            key={`${r}-${c}`}
                            className={`w-3.5 h-3.5 rounded-sm border border-[#140F1D] ${
                              lit ? 'bg-amber-400' : 'bg-slate-800'
                            }`}
                          />
                        );
                      }),
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-slate-300 text-center">
                    {line.name}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Fair Odds & Payout Table */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-slate-100">
                Symbol Weights &amp; Payouts
              </h3>
              <span className="text-xs font-mono-num text-slate-400">
                Win chance/spin: ~{report.anyWinProbabilityPercent.toFixed(1)}%
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-700 text-xs text-slate-400">
                    <th className="py-2 pr-3">Symbol</th>
                    <th className="py-2 px-2">Reel Odds</th>
                    <th className="py-2 px-2">3-Match</th>
                    <th className="py-2 px-2">2-Match</th>
                    <th className="py-2 pl-2 text-right">3-of-a-Kind Line %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-xs sm:text-sm">
                  {[...report.rows].reverse().map((row) => (
                    <tr key={row.symbol.id}>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <SlotSymbolSVG id={row.symbol.id} className="w-7 h-7 shrink-0" />
                          <span className="font-bold text-slate-100">{row.symbol.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono-num text-slate-300">
                        {row.singleReelChancePercent.toFixed(0)}%
                      </td>
                      <td className="py-2 px-2 font-mono-num font-bold text-amber-300">
                        {row.symbol.threeOfAKindMultiplier}x
                      </td>
                      <td className="py-2 px-2 font-mono-num text-emerald-300">
                        {row.symbol.twoOfAKindMultiplier > 0
                          ? `${row.symbol.twoOfAKindMultiplier}x`
                          : '—'}
                      </td>
                      <td className="py-2 pl-2 font-mono-num text-right text-slate-400">
                        {row.threeMatchPerLineChancePercent.toFixed(3)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
