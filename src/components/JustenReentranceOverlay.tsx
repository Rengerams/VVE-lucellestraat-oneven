import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, FileSearch, Sparkles, X } from 'lucide-react';
import { gameAudio } from '../game/audio';
import { assetUrl } from '../utils/assetUrl';

interface JustenReentranceOverlayProps {
  muted: boolean;
  onClose: () => void;
  onStartDossierSprint: () => void;
}

const CONFETTI_BITS = [
  { left: '8%', top: '12%', color: '#fbbf24', rotate: -18, delay: 0.15 },
  { left: '19%', top: '8%', color: '#2dd4bf', rotate: 24, delay: 0.22 },
  { left: '34%', top: '6%', color: '#f87171', rotate: -12, delay: 0.28 },
  { left: '54%', top: '5%', color: '#fbbf24', rotate: 16, delay: 0.18 },
  { left: '72%', top: '9%', color: '#2dd4bf', rotate: -22, delay: 0.24 },
  { left: '86%', top: '14%', color: '#facc15', rotate: 28, delay: 0.2 },
  { left: '92%', top: '34%', color: '#f87171', rotate: -30, delay: 0.32 },
  { left: '6%', top: '38%', color: '#2dd4bf', rotate: 14, delay: 0.3 },
];

export const JustenReentranceOverlay: React.FC<JustenReentranceOverlayProps> = ({
  muted,
  onClose,
  onStartDossierSprint,
}) => {
  useEffect(() => {
    if (!muted) {
      gameAudio.playRecordScratch();
    }
    const fanfareTimer = window.setTimeout(() => {
      if (!muted) {
        gameAudio.playFanfare();
      }
    }, 320);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(fanfareTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [muted, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="justen-comeback-title"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-transparent safe-p-4 sm:p-5"
    >
      {/* Dramatic rotating spotlight beams */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 0.42, scale: 1.05 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(251,191,36,0.45),rgba(13,148,136,0.2)_42%,transparent_72%)]"
      />

      {/* Confetti accents */}
      {CONFETTI_BITS.map((bit, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          initial={{ opacity: 0, y: -36, scale: 0.5, rotate: bit.rotate }}
          animate={{ opacity: [0, 1, 0.85], y: [ -36, 18, 8 ], scale: 1, rotate: bit.rotate + 35 }}
          transition={{ duration: 0.9, delay: bit.delay, ease: [0.22, 1, 0.36, 1] }}
          style={{ left: bit.left, top: bit.top, backgroundColor: bit.color }}
          className="pointer-events-none absolute hidden h-3 w-2 rounded-xs shadow sm:block"
        />
      ))}

      {/* Main poster card */}
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.72, y: 44, rotate: -3 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="relative max-h-[93dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border-4 border-amber-400 bg-[#0f172a] p-4 text-white shadow-[0_24px_80px_rgba(0,0,0,0.85),8px_8px_0px_#0d9488] sm:p-6"
      >
        {/* Slammed Stamp */}
        <motion.div
          initial={{ scale: 2.3, opacity: 0, rotate: -22 }}
          animate={{ scale: 1, opacity: 1, rotate: -9 }}
          transition={{ delay: 0.38, type: 'spring', stiffness: 360, damping: 18 }}
          className="pointer-events-none absolute right-3 top-14 z-10 rounded-md border-4 border-amber-200 bg-teal-600 px-3 py-1 font-mono text-xs font-black tracking-widest text-white shadow-lg sm:right-6 sm:top-16 sm:text-sm"
        >
          HERREZEN (OP PAPIER)!
        </motion.div>

        {/* Top breaking bar */}
        <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-white">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Breaking · Complex 7020
            </span>
            <span className="font-mono text-[11px] font-semibold text-amber-300">
              22 dec 2026
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sluit</span>
          </button>
        </div>

        {/* Dramatic Headline */}
        <div className="mt-4 text-center">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.35 }}
            className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-teal-300"
          >
            13 dagen na zijn “ontslag” op 9 december…
          </motion.p>
          <motion.h2
            id="justen-comeback-title"
            initial={{ opacity: 0, scale: 0.85, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.22, type: 'spring', stiffness: 300, damping: 20 }}
            className="mt-1 font-[var(--font-display)] text-3xl font-black tracking-tight text-amber-300 drop-shadow-[0_3px_0_rgba(0,0,0,0.8)] sm:text-5xl"
          >
            Justen is terug!*
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.44, duration: 0.4 }}
            className="mt-1.5 text-xs italic text-slate-200 sm:text-sm"
          >
            *Grapje natuurlijk — Geert pakte gewoon het verkeerde briefpapier. “Met vriendelijke groet, Justen van Leeuwen — VvE Manager”
          </motion.p>
        </div>

        {/* Evidence Contrast Grid */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.52, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          {/* Left: 9 Dec + 22 Dec Timeline */}
          <div className="space-y-2.5 sm:col-span-7">
            <div className="rounded-lg border border-red-400/55 bg-red-950/85 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-red-300">
                9 dec 2026 · Notulen ALV (Geert Bolsenbroek)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                “Inmiddels is <strong>Justen niet meer bij JVB in dienst</strong> en zal alles weer
                goed opgepakt gaan worden.”
              </p>
            </div>

            <div className="rounded-lg border border-teal-400/60 bg-teal-950/85 p-3">
              <p className="font-mono text-[10px] font-bold uppercase text-teal-200">
                22 dec 2026 · Uitnodiging 2e ALV (Brief 7020)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                Kop begeleidende mail: <strong>Contactpersoon G. Bolsenbroek</strong>.
                <br />
                Briefkop én beide handtekeningen: <strong>Justen van Leeuwen, VvE Manager</strong>!
              </p>
            </div>

            <div className="rounded-lg border border-amber-400/55 bg-amber-950/80 p-2.5 text-[11px] leading-relaxed text-amber-100">
              <strong className="text-amber-200">Agenda 11 jan 2027:</strong> “Alleen digitaal zonder video-ondersteuning — er
              wordt niets inhoudelijk meer besproken.” Rondvraag: <em>geen technische klachten!</em>
            </div>
          </div>

          {/* Right: Miniature mock of nearly blank Page 2 */}
          <div className="flex flex-col items-center justify-center sm:col-span-5">
            <div className="relative flex h-48 w-full max-w-[180px] flex-col justify-between rounded border border-stone-300 bg-stone-50 p-3.5 text-stone-900 shadow-lg rotate-1 sm:h-52">
              <div className="space-y-1">
                <p className="text-[10px] font-medium text-stone-700">Met vriendelijke groet,</p>
                <p className="text-[11px] font-black text-teal-800">Justen van Leeuwen</p>
                <p className="text-[10px] font-semibold text-stone-700">VvE Manager</p>
              </div>
              <div className="flex flex-1 items-center justify-center">
                <span className="rounded border border-dashed border-stone-400 px-2 py-1 text-center font-mono text-[10px] uppercase text-stone-600">
                  90% blanco blz. 2
                  <br />
                  op Justens oude briefpapier
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-stone-200 pt-1.5 font-mono text-[10px] text-stone-600">
                <span>Brief 7020</span>
                <span>Pagina 2 / 2</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.64, duration: 0.35 }}
          className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-between"
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <a
              href={assetUrl('/assets/aistudio/Brief_7020_20261222_61617113_cdadc82d.pdf')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Brief 7020 (PDF)</span>
            </a>
            <a
              href={assetUrl('/assets/aistudio/Agenda_Schriftelijke_vergadering___stemming_11-01-2027_fad078c6.pdf')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Agenda 11 jan</span>
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onStartDossierSprint}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-teal-200 bg-teal-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-teal-400"
            >
              <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Speel Dossier-Sprint</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border-2 border-amber-200 bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
            >
              Verder spelen
            </button>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
