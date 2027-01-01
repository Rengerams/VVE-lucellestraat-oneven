import React, { useState } from 'react';
import { Compass, Loader2, MessageSquareText, Send, Sparkles, X } from 'lucide-react';
import {
  MOOD_LABELS,
  NPC_TALK_PERSONAS,
  askNpcAi,
  type NpcTalkResponse,
} from '../ai/npcTalkClient';
import { gameAudio } from '../game/audio';

interface NpcAiDialogProps {
  initialNpcId?: string;
  portiekLabel?: string;
  playerScore: number;
  collectedCount: number;
  lang?: 'nl' | 'en';
  onClose: () => void;
}

interface ChatTurn {
  id: number;
  npcName: string;
  badgeColor: string;
  playerText: string;
  reply: NpcTalkResponse;
}

export const NpcAiDialog: React.FC<NpcAiDialogProps> = ({
  initialNpcId,
  portiekLabel,
  playerScore,
  collectedCount,
  lang = 'nl',
  onClose,
}) => {
  const en = lang === 'en';
  const [selectedId, setSelectedId] = useState(
    NPC_TALK_PERSONAS.some((p) => p.id === initialNpcId)
      ? initialNpcId!
      : NPC_TALK_PERSONAS[0].id
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const persona = NPC_TALK_PERSONAS.find((p) => p.id === selectedId) ?? NPC_TALK_PERSONAS[0];

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    setLoading(true);
    setErrorMsg(null);
    gameAudio.playTick(520);

    try {
      const reply = await askNpcAi({
        npcId: persona.id,
        npcName: persona.name,
        npcPersonality: persona.personality,
        playerAction: clean,
        playerScore,
        collectedCount,
        portiekLabel: portiekLabel ?? persona.portiekLabel,
        language: lang,
      });
      setTurns((prev) => [
        {
          id: Date.now(),
          npcName: persona.name,
          badgeColor: persona.badgeColor,
          playerText: clean,
          reply,
        },
        ...prev.slice(0, 7),
      ]);
      setInput('');
      gameAudio.playWackyPop(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Er ging iets mis.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={en ? 'Talk to Lucellestraat characters' : 'Praat met bewoners & JVB'}
      className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/80 safe-p-3 backdrop-blur-sm"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-[#10151f] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#141b28] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {en ? 'Live Character Dialogue' : 'Dynamische Buren- & JVB-Chat'}
              </p>
              <h2 className="font-[var(--font-display)] text-sm font-bold sm:text-base">
                {persona.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/15"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Close' : 'Sluit'}</span>
          </button>
        </div>

        {/* Character Selector */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0d1118] px-3 py-2">
          {NPC_TALK_PERSONAS.map((p) => {
            const active = p.id === persona.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setErrorMsg(null);
                  gameAudio.playTick(440);
                }}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
                style={active ? { borderColor: p.badgeColor } : undefined}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: p.badgeColor }}
                  aria-hidden="true"
                />
                <span>{p.name.split(' (')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Context Bar + Quick Prompts */}
        <div className="space-y-2 border-b border-white/10 bg-[#121824] px-4 py-2.5">
          <p className="text-[11px] text-slate-300">
            {persona.role} ·{' '}
            <span className="font-mono text-amber-300">
              {playerScore} {en ? 'pts' : 'ptn'} · {collectedCount}/32 {en ? 'items' : 'bewijs'}
            </span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {persona.quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-amber-400/60 hover:bg-amber-500/15 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
                <span>{q}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Log */}
        <div className="min-h-[180px] flex-1 space-y-3 overflow-y-auto bg-[#0b0f17] p-4">
          {errorMsg && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
              {errorMsg}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-950/30 px-3 py-2.5 text-xs text-amber-100">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" aria-hidden="true" />
              <span>
                {persona.name} {en ? 'is thinking...' : 'zoekt in de notulen...'}
              </span>
            </div>
          )}

          {turns.length === 0 && !loading && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              {en
                ? 'Pick a quick question or type your own line to talk in real time.'
                : 'Kies een vraag hierboven of typ zelf iets om direct in gesprek te gaan.'}
            </div>
          )}

          {turns.map((t) => {
            const moodMeta = MOOD_LABELS[t.reply.mood] ?? MOOD_LABELS.sarcastic;
            return (
              <div
                key={t.id}
                className="space-y-2 rounded-xl border border-white/10 bg-[#121824] p-3"
              >
                <p className="text-[11px] font-medium text-slate-400">
                  {en ? 'You' : 'Jij'}: <span className="text-slate-200">“{t.playerText}”</span>
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: t.badgeColor }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-white">{t.npcName}</span>
                  <span
                    className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: `${moodMeta.color}25`,
                      color: moodMeta.color,
                    }}
                  >
                    {en ? moodMeta.en : moodMeta.nl}
                  </span>
                  {t.reply.source === 'local' && (
                    <span className="rounded border border-white/12 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {en ? 'Local Dossier' : 'Dossier-automaat'}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-amber-50">{t.reply.npcDialogue}</p>
                {t.reply.questHint && (
                  <p className="inline-flex items-center gap-1.5 rounded bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200">
                    <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t.reply.questHint}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex gap-2 border-t border-white/10 bg-[#121824] p-3"
        >
          <input
            type="text"
            value={input}
            maxLength={320}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              en ? `Ask ${persona.name}...` : `Stel een vraag aan ${persona.name}...`
            }
            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Send' : 'Stuur'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
