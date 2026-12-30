import React, { useEffect } from 'react';
import { CheckCircle2, Gamepad2, Play, X } from 'lucide-react';

interface MiniGameEntry {
  id: string;
  title: string;
  subtitle: string;
  bonus: string;
  accent: string;
}

const MINI_GAMES: MiniGameEntry[] = [
  {
    id: 'actie-deurdranger',
    title: 'Schroef de Deurdranger Vast!',
    subtitle: 'Timing-game bij hek nr. 1 (unaniem besloten in nov 2025)',
    bonus: '+180 ptn',
    accent: 'border-emerald-400/50 hover:border-emerald-300',
  },
  {
    id: 'actie-berging',
    title: '0-Watt AA-Batterijlamp',
    subtitle: 'Zwengel zonder één elektron VvE-stroom te verbruiken',
    bonus: '+180 ptn',
    accent: 'border-amber-400/50 hover:border-amber-300',
  },
  {
    id: 'story-meeuwen-2022',
    title: 'Verjaag de Slachtafval-Meeuwen',
    subtitle: 'Red de tv-schotel uit verbodsjaar 2022',
    bonus: '+200 ptn',
    accent: 'border-purple-400/50 hover:border-purple-300',
  },
  {
    id: 'story-hageman-2019',
    title: 'Hageman Inspectie (Dossier 10079)',
    subtitle: 'Roestende stalen liggers of “oud binnenmuurtje”?',
    bonus: '+220 ptn',
    accent: 'border-sky-400/50 hover:border-sky-300',
  },
  {
    id: 'stunt-standleiding-baksteen',
    title: 'De Enkele Baksteen & Standleiding',
    subtitle: 'Met echte schachtfoto (IMG_6829): zoek 3 afwijkingen',
    bonus: '+220 ptn',
    accent: 'border-orange-400/50 hover:border-orange-300',
  },
  {
    id: 'stunt-gordijnrail-23-1',
    title: 'Gordijnrail-Balans boven Kozijn',
    subtitle: 'Met echte foto (IMG_6834): houd de roede 5 sec recht',
    bonus: '+200 ptn',
    accent: 'border-rose-400/50 hover:border-rose-300',
  },
  {
    id: 'stunt-pet-en-website',
    title: 'JVB Antwoord-Bingo',
    subtitle: 'Scoor 3 op een rij met klassieke VvE-afpoeierzinnen',
    bonus: '+240 ptn',
    accent: 'border-yellow-400/50 hover:border-yellow-300',
  },
  {
    id: 'stunt-quorum-volmacht',
    title: 'Quorum-Check: 721 Stemmen',
    subtitle: 'Keur stemkaarten & volmachten goed of af (361 nodig)',
    bonus: '+240 ptn',
    accent: 'border-cyan-400/50 hover:border-cyan-300',
  },
  {
    id: 'stunt-dubbele-uitbetaling',
    title: 'Kascontrole: Dubbele € 392,48',
    subtitle: 'Ontmasker 3 spookposten op de aanmaning van 21 dec 2026',
    bonus: '+250 ptn',
    accent: 'border-lime-400/50 hover:border-lime-300',
  },
  {
    id: 'stunt-justen-handtekening',
    title: 'Wie is de Afzender?',
    subtitle: 'Spot 4 echte tegenstrijdigheden uit het VvE-dossier',
    bonus: '+260 ptn',
    accent: 'border-fuchsia-400/50 hover:border-fuchsia-300',
  },
  {
    id: 'stunt-hageman-scheuren',
    title: 'Hageman Scheurwijzer & Zink-KB Lab',
    subtitle: 'Meet de 0,1 mm haarscheur, beoordeel foto 1–9 & las zinkblokjes (foto 10)',
    bonus: '+240 ptn',
    accent: 'border-teal-400/50 hover:border-teal-300',
  },
  {
    id: 'stunt-race-geert-bolsenbroek',
    title: 'Straatrace vs. Geert Bolsenbroek',
    subtitle: 'Hij speelt keihard vals met spookvolmachten & lege pagina 4!',
    bonus: '+280 ptn',
    accent: 'border-red-400/60 hover:border-red-300',
  },
];

interface MiniGamePickerModalProps {
  collectedIds: string[];
  onSelect: (stuntId: string) => void;
  onClose: () => void;
}

export const MiniGamePickerModal: React.FC<MiniGamePickerModalProps> = ({
  collectedIds,
  onSelect,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const doneCount = MINI_GAMES.filter((m) => collectedIds.includes(m.id)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mini-games overzicht"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-transparent safe-p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl border-2 border-amber-400/60 bg-[#141821] p-5 text-white shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <div>
              <p className="font-mono text-[11px] font-bold uppercase text-amber-300">
                Direct spelen of opnieuw proberen ({doneCount}/{MINI_GAMES.length} behaald)
              </p>
              <h2 className="font-[var(--font-display)] text-xl font-bold leading-tight">
                Alle {MINI_GAMES.length} Buurt- &amp; ALV-Mini-games
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded border border-white/20 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sluit</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {MINI_GAMES.map((game) => {
            const done = collectedIds.includes(game.id);
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => onSelect(game.id)}
                className={`flex cursor-pointer flex-col justify-between gap-2 rounded-lg border-2 bg-white/5 p-3.5 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-white/10 hover:shadow-lg active:translate-y-0 ${game.accent}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-300">
                      {game.bonus}
                    </span>
                    {done ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Behaald
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-slate-400">Open</span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white">{game.title}</h3>
                  <p className="text-xs leading-snug text-slate-300">{game.subtitle}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300">
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>{done ? 'Opnieuw spelen' : 'Start mini-game'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
