import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CarFront,
  Cloud,
  Crown,
  ExternalLink,
  Flame,
  LogIn,
  LogOut,
  Megaphone,
  Radio,
  Send,
  ShieldAlert,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import {
  DIPLOMA_MAX_SCORE,
  getDiplomaForScore,
  getGameDiplomaProgress,
} from '../data/diplomaData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { WORLD_ITEMS } from '../game/gameData';
import type { GameHudSnapshot } from '../game/GameCanvas';

export interface LiveGameScore {
  scoreId: string;
  ownerUid: string;
  callsign: string;
  score: number;
  collectedCount: number;
  diplomaScore: number;
  bestTimeSeconds: number;
  endingId: 'playing' | 'slecht' | 'normaal' | 'goed' | 'geheim';
  carMissionWon: boolean;
  roastLine: string;
  updatedAtIso: string;
}

export type ShoutCategory = 'quorum' | 'dak' | 'justen' | 'incasso' | 'stunt';
export type ShoutMood = 'furieus' | 'sarcastisch' | 'forensisch' | 'victorie';

export interface LiveAlvShout {
  shoutId: string;
  ownerUid: string;
  callsign: string;
  category: ShoutCategory;
  mood: ShoutMood;
  message: string;
  updatedAtIso: string;
}

interface LiveArenaHubModalProps {
  lang?: 'en' | 'nl';
  initialTab?: 'scores' | 'shouts';
  snapshot: GameHudSnapshot;
  scores: LiveGameScore[];
  shouts: LiveAlvShout[];
  cloudError: string | null;
  onClose: () => void;
}

const ROAST_PRESETS_NL = [
  '26/26 Renger Vegting — Waar is die presentielijst?!',
  'Dak “in goede staat” in 2024 → €75.000 in 2026. Knap hoor!',
  'Justen heeft dit spandoek ook blind ondertekend.',
  'Spookvolmacht onderschept in de rode leasebak!',
];

const SHOUT_PRESETS_NL: Array<{ category: ShoutCategory; mood: ShoutMood; text: string }> = [
  {
    category: 'quorum',
    mood: 'forensisch',
    text: 'GEEN PRESENTIELIJST = GEEN QUORUM. ART. 5:126 BW NU!',
  },
  {
    category: 'dak',
    mood: 'furieus',
    text: '€75.000 VOOR EEN DAK DAT VOLGENS JULLIE IN GOEDE STAAT WAS?!',
  },
  {
    category: 'justen',
    mood: 'sarcastisch',
    text: 'Schrödingers Beheerder: wel tekenen op 22 dec, maar niet aanwezig?',
  },
  {
    category: 'incasso',
    mood: 'sarcastisch',
    text: 'Binnen 24u reageren als je om de presentielijst vraagt: ho ho, rustig!',
  },
];

const CATEGORY_META: Record<ShoutCategory, { label: string; cls: string }> = {
  quorum: { label: 'Quorum 5:126', cls: 'border-sky-400/50 bg-sky-500/20 text-sky-200' },
  dak: { label: 'Dak €75k', cls: 'border-amber-400/50 bg-amber-500/20 text-amber-200' },
  justen: { label: 'Justen Gate', cls: 'border-teal-400/50 bg-teal-500/20 text-teal-200' },
  incasso: { label: 'Incasso Speed', cls: 'border-red-400/50 bg-red-500/20 text-red-200' },
  stunt: { label: 'Straatstunt', cls: 'border-purple-400/50 bg-purple-500/20 text-purple-200' },
};

const MOOD_META: Record<ShoutMood, { labelNl: string; labelEn: string }> = {
  furieus: { labelNl: 'Furieus', labelEn: 'Furious' },
  sarcastisch: { labelNl: 'Sarcastisch', labelEn: 'Sarcastic' },
  forensisch: { labelNl: 'Forensisch', labelEn: 'Forensic' },
  victorie: { labelNl: 'Victorie', labelEn: 'Victory' },
};

const ENDING_BADGE: Record<LiveGameScore['endingId'], { labelNl: string; labelEn: string; cls: string }> = {
  geheim: {
    labelNl: 'Geheim Einde',
    labelEn: 'Secret Ending',
    cls: 'border-amber-300/70 bg-amber-400/20 text-amber-200',
  },
  goed: {
    labelNl: 'ALV Gewonnen',
    labelEn: 'ALV Won',
    cls: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  },
  normaal: {
    labelNl: 'Normaal Einde',
    labelEn: 'Standard Ending',
    cls: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
  },
  slecht: {
    labelNl: 'Overrompeld',
    labelEn: 'Defeated',
    cls: 'border-red-400/50 bg-red-500/20 text-red-200',
  },
  playing: {
    labelNl: 'In Actie',
    labelEn: 'Active Run',
    cls: 'border-white/25 bg-white/10 text-slate-200',
  },
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function useLiveArenaSync(enabled: boolean, lang: 'en' | 'nl') {
  const { user, authReady } = useFirebaseAuth();
  const [scores, setScores] = useState<LiveGameScore[]>([]);
  const [shouts, setShouts] = useState<LiveAlvShout[]>([]);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !authReady || !user) {
      setScores([]);
      setShouts([]);
      return;
    }
    setCloudError(null);

    const scoresQuery = query(
      collection(db, 'gameScores'),
      where('visibility', '==', 'shared'),
      limit(40)
    );
    const shoutsQuery = query(
      collection(db, 'alvShouts'),
      where('visibility', '==', 'shared'),
      limit(40)
    );

    const unsubScores = onSnapshot(
      scoresQuery,
      (snap) => {
        const list: LiveGameScore[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const ts =
            d.updatedAt instanceof Timestamp
              ? d.updatedAt.toDate().toISOString()
              : new Date().toISOString();
          list.push({
            scoreId: docSnap.id,
            ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : docSnap.id,
            callsign: typeof d.callsign === 'string' ? d.callsign : 'Eigenaar',
            score: typeof d.score === 'number' ? d.score : 0,
            collectedCount: typeof d.collectedCount === 'number' ? d.collectedCount : 0,
            diplomaScore: typeof d.diplomaScore === 'number' ? d.diplomaScore : 0,
            bestTimeSeconds: typeof d.bestTimeSeconds === 'number' ? d.bestTimeSeconds : 0,
            endingId:
              d.endingId === 'geheim' ||
              d.endingId === 'goed' ||
              d.endingId === 'normaal' ||
              d.endingId === 'slecht'
                ? d.endingId
                : 'playing',
            carMissionWon: Boolean(d.carMissionWon),
            roastLine: typeof d.roastLine === 'string' ? d.roastLine : '',
            updatedAtIso: ts,
          });
        });
        list.sort(
          (a, b) =>
            b.score - a.score ||
            b.diplomaScore - a.diplomaScore ||
            a.bestTimeSeconds - b.bestTimeSeconds
        );
        setScores(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'gameScores');
        } catch (wrapped) {
          console.warn(wrapped);
          setCloudError(
            lang === 'en'
              ? 'Could not sync live Hall of Fame from cloud.'
              : 'Kon live Hall of Fame niet uit de cloud laden.'
          );
        }
      }
    );

    const unsubShouts = onSnapshot(
      shoutsQuery,
      (snap) => {
        const list: LiveAlvShout[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const ts =
            d.updatedAt instanceof Timestamp
              ? d.updatedAt.toDate().toISOString()
              : new Date().toISOString();
          list.push({
            shoutId: docSnap.id,
            ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : docSnap.id,
            callsign: typeof d.callsign === 'string' ? d.callsign : 'Eigenaar',
            category:
              d.category === 'dak' ||
              d.category === 'justen' ||
              d.category === 'incasso' ||
              d.category === 'stunt'
                ? d.category
                : 'quorum',
            mood:
              d.mood === 'sarcastisch' ||
              d.mood === 'forensisch' ||
              d.mood === 'victorie'
                ? d.mood
                : 'furieus',
            message: typeof d.message === 'string' ? d.message : '',
            updatedAtIso: ts,
          });
        });
        list.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
        setShouts(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'alvShouts');
        } catch (wrapped) {
          console.warn(wrapped);
        }
      }
    );

    return () => {
      unsubScores();
      unsubShouts();
    };
  }, [authReady, enabled, lang, user]);

  return { scores, shouts, cloudError };
}

export const LiveArenaHubModal: React.FC<LiveArenaHubModalProps> = ({
  lang = 'nl',
  initialTab = 'scores',
  snapshot,
  scores,
  shouts,
  cloudError,
  onClose,
}) => {
  const en = lang === 'en';
  const { user, signingIn, authError, signIn, signOut } = useFirebaseAuth();
  const [tab, setTab] = useState<'scores' | 'shouts'>(initialTab);

  const { score: currentDiplomaScore, tier: currentDiplomaTier } = getGameDiplomaProgress(
    snapshot.collectedIds.length,
    WORLD_ITEMS.length
  );

  const myScore = useMemo(
    () => (user ? scores.find((s) => s.scoreId === user.uid) ?? null : null),
    [scores, user]
  );
  const myShout = useMemo(
    () => (user ? shouts.find((s) => s.shoutId === user.uid) ?? null : null),
    [shouts, user]
  );

  const [callsign, setCallsign] = useState('Eigenaar 1-35');
  const [roastLine, setRoastLine] = useState(ROAST_PRESETS_NL[0]);
  const [shoutCategory, setShoutCategory] = useState<ShoutCategory>('quorum');
  const [shoutMood, setShoutMood] = useState<ShoutMood>('furieus');
  const [shoutMessage, setShoutMessage] = useState(SHOUT_PRESETS_NL[0].text);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (myScore) {
      setCallsign(myScore.callsign);
      if (myScore.roastLine) setRoastLine(myScore.roastLine);
    } else if (user?.displayName) {
      setCallsign(user.displayName.split(' ')[0].slice(0, 24) || 'Eigenaar 1-35');
    }
  }, [myScore, user?.displayName]);

  useEffect(() => {
    if (myShout) {
      setShoutCategory(myShout.category);
      setShoutMood(myShout.mood);
      setShoutMessage(myShout.message);
      if (!myScore) setCallsign(myShout.callsign);
    }
  }, [myShout, myScore]);

  const handlePublishScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErrMsg(null);
    setFeedback(null);

    const safeCallsign = callsign.trim().slice(0, 28) || 'Eigenaar 1-35';
    const safeRoast = roastLine.trim().slice(0, 140);
    const runEnding: LiveGameScore['endingId'] =
      snapshot.endingId ?? (snapshot.phase === 'victory' ? 'goed' : snapshot.phase === 'defeat' ? 'slecht' : 'playing');

    const bestScoreVal = Math.max(
      myScore?.score ?? 0,
      Math.max(0, Math.min(999999, Math.round(snapshot.score)))
    );
    const bestCollected = Math.max(
      myScore?.collectedCount ?? 0,
      Math.max(0, Math.min(31, snapshot.collectedIds.length))
    );
    const bestDiploma = Math.max(myScore?.diplomaScore ?? 0, currentDiplomaScore);
    const elapsedVal = Math.max(0, Math.min(86400, Math.round(snapshot.elapsedSeconds)));
    const bestTime =
      myScore && myScore.bestTimeSeconds > 0 && elapsedVal > 0
        ? Math.min(myScore.bestTimeSeconds, elapsedVal)
        : elapsedVal || (myScore?.bestTimeSeconds ?? 0);

    const rankOrder: Record<LiveGameScore['endingId'], number> = {
      geheim: 4,
      goed: 3,
      normaal: 2,
      playing: 1,
      slecht: 0,
    };
    const finalEnding =
      myScore && rankOrder[myScore.endingId] > rankOrder[runEnding] ? myScore.endingId : runEnding;

    const ref = doc(db, 'gameScores', user.uid);
    try {
      if (myScore) {
        await updateDoc(ref, {
          callsign: safeCallsign,
          score: bestScoreVal,
          collectedCount: bestCollected,
          diplomaScore: bestDiploma,
          bestTimeSeconds: bestTime,
          endingId: finalEnding,
          carMissionWon: Boolean(myScore.carMissionWon || snapshot.carMissionWon),
          roastLine: safeRoast,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          scoreId: user.uid,
          ownerUid: user.uid,
          callsign: safeCallsign,
          score: bestScoreVal,
          collectedCount: bestCollected,
          diplomaScore: bestDiploma,
          bestTimeSeconds: bestTime,
          endingId: finalEnding,
          carMissionWon: Boolean(snapshot.carMissionWon),
          roastLine: safeRoast,
          visibility: 'shared',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback(
        en
          ? 'Your Hall of Fame entry is now synced live to Firebase!'
          : 'Je Hall of Fame-score staat nu live in Firebase voor heel Lucellestraat!'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, myScore ? OperationType.UPDATE : OperationType.CREATE, `gameScores/${user.uid}`);
      } catch (wrapped) {
        console.error(wrapped);
        setErrMsg(
          en
            ? 'Could not publish score (verify Google account email is verified).'
            : 'Kon score niet opslaan (controleer of je Google-e-mailadres geverifieerd is).'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteScore = async () => {
    if (!user || !myScore) return;
    setBusy(true);
    setErrMsg(null);
    try {
      await deleteDoc(doc(db, 'gameScores', user.uid));
      setFeedback(en ? 'Leaderboard entry removed.' : 'Score uit de Hall of Fame verwijderd.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `gameScores/${user.uid}`);
      } catch {
        setErrMsg(en ? 'Could not remove score.' : 'Kon score niet verwijderen.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePublishShout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const safeMsg = shoutMessage.trim().slice(0, 160);
    if (safeMsg.length < 2) {
      setErrMsg(en ? 'Banner text needs at least 2 characters.' : 'Spandoektekst moet minstens 2 tekens bevatten.');
      return;
    }
    setBusy(true);
    setErrMsg(null);
    setFeedback(null);
    const safeCallsign = callsign.trim().slice(0, 28) || 'Eigenaar 1-35';
    const ref = doc(db, 'alvShouts', user.uid);
    try {
      if (myShout) {
        await updateDoc(ref, {
          callsign: safeCallsign,
          category: shoutCategory,
          mood: shoutMood,
          message: safeMsg,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          shoutId: user.uid,
          ownerUid: user.uid,
          callsign: safeCallsign,
          category: shoutCategory,
          mood: shoutMood,
          message: safeMsg,
          visibility: 'shared',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setFeedback(
        en
          ? 'Your protest banner is now live on the in-game street ticker!'
          : 'Je protestspandoek draait nu live mee op de straat-ticker in het 3D-spel!'
      );
    } catch (err) {
      try {
        handleFirestoreError(err, myShout ? OperationType.UPDATE : OperationType.CREATE, `alvShouts/${user.uid}`);
      } catch (wrapped) {
        console.error(wrapped);
        setErrMsg(
          en ? 'Could not hang protest banner.' : 'Kon spandoek niet ophangen.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteShout = async () => {
    if (!user || !myShout) return;
    setBusy(true);
    setErrMsg(null);
    try {
      await deleteDoc(doc(db, 'alvShouts', user.uid));
      setFeedback(en ? 'Protest banner taken down.' : 'Spandoek weggehaald.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `alvShouts/${user.uid}`);
      } catch {
        setErrMsg(en ? 'Could not delete banner.' : 'Kon spandoek niet verwijderen.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-[#0d131f] text-white shadow-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 bg-[#11192a] px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-300">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
              <span>Firebase Live Arena · Lucellestraat 1–35</span>
            </p>
            <h2 className="truncate font-[var(--font-display)] text-lg font-semibold text-white sm:text-xl">
              {en
                ? 'Live Hall of Fame & Street Protest Banners'
                : 'Live Hall of Fame & ALV-Spandoekenbord'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Sign out' : 'Uitloggen'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{signingIn ? (en ? 'Connecting…' : 'Verbinden…') : en ? 'Google Sign-In' : 'Inloggen met Google'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Back' : 'Terug'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 bg-[#0b101b] px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={() => setTab('scores')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
            tab === 'scores'
              ? 'bg-amber-400 text-stone-950'
              : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{en ? `Hall of Fame (${scores.length})` : `Hall of Fame (${scores.length})`}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('shouts')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
            tab === 'shouts'
              ? 'bg-red-500 text-white'
              : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{en ? `Protest Banners (${shouts.length})` : `Spandoekenbord (${shouts.length})`}</span>
        </button>
        <span className="ml-auto hidden font-mono text-[11px] text-slate-400 sm:inline">
          {en ? 'Current run:' : 'Huidige run:'}{' '}
          <strong className="text-amber-300">{snapshot.score} pts</strong> ·{' '}
          <strong className="text-emerald-300">
            {currentDiplomaScore}/{DIPLOMA_MAX_SCORE} ({currentDiplomaTier.title[lang]})
          </strong>
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {(cloudError || authError || errMsg) && (
          <div className="flex flex-col gap-2 rounded-xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
              <span>{errMsg || cloudError || authError}</span>
            </div>
            {authError && authError.includes('Authorized domains') && (
              <a
                href="https://console.firebase.google.com/project/gen-lang-client-0233521277/authentication/settings"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-red-300/50 bg-red-950/60 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-900"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>Firebase Settings</span>
              </a>
            )}
          </div>
        )}

        {feedback && (
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-100">
            {feedback}
          </div>
        )}

        {!user && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
            <p className="font-bold text-amber-200">
              {en
                ? 'Sign in with Google to enter the live Firebase Hall of Fame & broadcast your banner onto the street ticker!'
                : 'Log in met Google om jouw score + 0–26 Renger Vegting-ranglijst live te publiceren en je eigen spandoek door het 3D-spel te laten rollen!'}
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn()}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Sign in with Google now' : 'Nu inloggen met Google'}</span>
            </button>
          </div>
        )}

        {tab === 'scores' ? (
          <>
            {user && (
              <form
                onSubmit={handlePublishScore}
                className="rounded-xl border border-white/15 bg-[#131c2e] p-4 shadow-lg"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {myScore
                        ? en
                          ? 'Update Your Live Hall of Fame Entry'
                          : 'Werk jouw Live Hall of Fame-plek bij'
                        : en
                          ? 'Publish Your Run to Live Hall of Fame'
                          : 'Zet jouw run live in de Hall of Fame'}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      {en
                        ? `Current run: ${snapshot.score} pts · ${currentDiplomaScore}/${DIPLOMA_MAX_SCORE} (${currentDiplomaTier.title.en}) · ${formatTime(snapshot.elapsedSeconds)}`
                        : `Huidige run: ${snapshot.score} ptn · ${currentDiplomaScore}/${DIPLOMA_MAX_SCORE} (${currentDiplomaTier.title.nl}) · ${formatTime(snapshot.elapsedSeconds)}`}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                    <Cloud className="h-3 w-3" aria-hidden="true" />
                    <span>Firebase Sync</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {en ? 'Callsign / Unit' : 'Schuilnaam / Huisnr'}
                    </label>
                    <input
                      type="text"
                      maxLength={28}
                      required
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      placeholder="bv. Renger 23-1"
                      className="mt-1 w-full rounded-lg border border-white/20 bg-[#0a101b] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {en ? 'Unhinged ALV Roast Line (optional)' : 'Scherpe ALV-Roast / Slogan (optioneel)'}
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={roastLine}
                      onChange={(e) => setRoastLine(e.target.value)}
                      placeholder="bv. Waar is de presentielijst?!"
                      className="mt-1 w-full rounded-lg border border-white/20 bg-[#0a101b] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {ROAST_PRESETS_NL.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRoastLine(preset)}
                      className="cursor-pointer rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {myScore && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteScore()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{en ? 'Remove' : 'Verwijder'}</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {myScore
                        ? en
                          ? 'Update Best Score'
                          : 'Score Bijwerken'
                        : en
                          ? 'Publish to Hall of Fame'
                          : 'Publiceer naar Hall of Fame'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Live Ranked List */}
            <div className="space-y-2.5">
              {scores.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#121927] p-6 text-center text-xs text-slate-300">
                  {user
                    ? en
                      ? 'No verified scores yet — be the first owner to claim #1!'
                      : 'Nog geen live scores — zet als eerste jouw run (of 26/26 Renger Vegting!) op nummer 1!'
                    : en
                      ? 'Sign in with Google to view live verified scores from all neighbors.'
                      : 'Log in met Google om de gedeelde live ranglijst van alle buren te bekijken.'}
                </div>
              ) : (
                scores.map((entry, idx) => {
                  const tier = getDiplomaForScore(entry.diplomaScore);
                  const ending = ENDING_BADGE[entry.endingId];
                  const isMine = user?.uid === entry.ownerUid;
                  return (
                    <div
                      key={entry.scoreId}
                      className={`flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                        idx === 0
                          ? 'border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-[#141d2e] to-[#111827]'
                          : isMine
                            ? 'border-sky-400/60 bg-[#132033]'
                            : 'border-white/12 bg-[#111827]'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-black ${
                            idx === 0
                              ? 'bg-amber-400 text-stone-950'
                              : idx === 1
                                ? 'bg-slate-200 text-stone-950'
                                : idx === 2
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {idx === 0 ? <Crown className="h-4 w-4" aria-hidden="true" /> : `#${idx + 1}`}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-white">
                              {entry.callsign}
                            </span>
                            {isMine && (
                              <span className="rounded bg-sky-500/30 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-sky-200">
                                {en ? 'YOU' : 'JIJ'}
                              </span>
                            )}
                            <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${ending.cls}`}>
                              {en ? ending.labelEn : ending.labelNl}
                            </span>
                            {entry.carMissionWon && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                                <CarFront className="h-3 w-3" aria-hidden="true" />
                                <span>Leasebak ✓</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-300">
                            <span className="inline-flex items-center gap-1 text-emerald-300">
                              <Award className="h-3 w-3" aria-hidden="true" />
                              {entry.diplomaScore}/{DIPLOMA_MAX_SCORE} · {tier.title[lang]}
                            </span>
                            <span className="text-white/25">·</span>
                            <span>{entry.collectedCount}/{WORLD_ITEMS.length} bewijs</span>
                            <span className="text-white/25">·</span>
                            <span>{formatTime(entry.bestTimeSeconds)}</span>
                          </div>
                          {entry.roastLine && (
                            <p className="mt-1.5 text-xs italic text-amber-100/90">
                              &ldquo;{entry.roastLine}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right font-mono">
                        <p className="text-xl font-black text-amber-300 tabular-nums">{entry.score}</p>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {en ? 'pts' : 'punten'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <>
            {user && (
              <form
                onSubmit={handlePublishShout}
                className="rounded-xl border border-red-400/35 bg-[#19131c] p-4 shadow-lg"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <Flame className="h-4 w-4 text-red-400" aria-hidden="true" />
                      <span>
                        {myShout
                          ? en
                            ? 'Update Your Live Street Protest Banner'
                            : 'Pas jouw live ALV-spandoek aan'
                          : en
                            ? 'Hang a Live Street Protest Banner'
                            : 'Hang een live ALV-spandoek op in de 3D-straat'}
                      </span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      {en
                        ? 'Streams live onto the in-game ticker across every signed-in player.'
                        : 'Draait realtime mee in de straat-ticker van alle ingelogde spelers.'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {en ? 'Callsign' : 'Naam / Nummer'}
                    </label>
                    <input
                      type="text"
                      maxLength={28}
                      required
                      value={callsign}
                      onChange={(e) => setCallsign(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/20 bg-[#0d0a10] px-3 py-1.5 text-xs text-white focus:border-red-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {en ? 'Topic' : 'Onderwerp'}
                    </label>
                    <select
                      value={shoutCategory}
                      onChange={(e) => setShoutCategory(e.target.value as ShoutCategory)}
                      className="mt-1 w-full rounded-lg border border-white/20 bg-[#0d0a10] px-3 py-1.5 text-xs text-white focus:border-red-400 focus:outline-none"
                    >
                      {Object.entries(CATEGORY_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {en ? 'Tone' : 'Toon'}
                    </label>
                    <select
                      value={shoutMood}
                      onChange={(e) => setShoutMood(e.target.value as ShoutMood)}
                      className="mt-1 w-full rounded-lg border border-white/20 bg-[#0d0a10] px-3 py-1.5 text-xs text-white focus:border-red-400 focus:outline-none"
                    >
                      {Object.entries(MOOD_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {en ? v.labelEn : v.labelNl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3">
                  <label className="block text-[11px] font-semibold text-slate-300">
                    {en ? 'Banner Text (max 160 chars)' : 'Spandoektekst (max 160 tekens)'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={shoutMessage}
                    onChange={(e) => setShoutMessage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/20 bg-[#0d0a10] px-3 py-2 text-xs font-medium text-white focus:border-red-400 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {SHOUT_PRESETS_NL.map((p) => (
                      <button
                        key={p.text}
                        type="button"
                        onClick={() => {
                          setShoutCategory(p.category);
                          setShoutMood(p.mood);
                          setShoutMessage(p.text);
                        }}
                        className="cursor-pointer rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 hover:border-red-400/60 hover:text-red-200"
                      >
                        {p.text}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {myShout && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteShout()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{en ? 'Take down' : 'Haal weg'}</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-400 disabled:opacity-50"
                  >
                    <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{en ? 'Broadcast Live Banner' : 'Zend Spandoek Live Uit'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {shouts.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#121927] p-6 text-center text-xs text-slate-300">
                  {user
                    ? en
                      ? 'No live banners hung yet — be the first to shout at the ALV!'
                      : 'Nog geen live spandoeken opgehangen — breek het ijs voor de ALV!'
                    : en
                      ? 'Sign in with Google to view and hang live protest banners.'
                      : 'Log in met Google om live buren-spandoeken te zien én op te hangen.'}
                </div>
              ) : (
                shouts.map((item) => {
                  const cat = CATEGORY_META[item.category];
                  const moodLabel = en ? MOOD_META[item.mood].labelEn : MOOD_META[item.mood].labelNl;
                  const isMine = user?.uid === item.ownerUid;
                  return (
                    <div
                      key={item.shoutId}
                      className={`rounded-xl border p-3.5 ${
                        isMine ? 'border-red-400/60 bg-[#20141c]' : 'border-white/12 bg-[#111827]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${cat.cls}`}>
                            {cat.label}
                          </span>
                          <span className="text-xs font-bold text-white">{item.callsign}</span>
                          {isMine && (
                            <span className="rounded bg-red-500/30 px-1.5 py-0.5 font-mono text-[9px] font-bold text-red-200">
                              {en ? 'YOUR BANNER' : 'JOUW SPANDOEK'}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          {moodLabel}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold leading-snug text-amber-100">
                        &ldquo;{item.message}&rdquo;
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
