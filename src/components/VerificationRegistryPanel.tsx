import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  FileCheck2,
  LogIn,
  LogOut,
  Save,
  ShieldAlert,
} from 'lucide-react';
import {
  collection,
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
  DOSSIER_VERIFICATION_ITEMS,
  loadLocalVerifications,
  mapVerificationToDocumentStatus,
  VERIFICATION_STORAGE_KEY,
  type StoredVerificationRecord,
  type VerificationCategory,
  type VerificationStatus,
} from '../data/verificationDefaults';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { DocumentStatus } from '../types/dossier';
import { assetUrl } from '../utils/assetUrl';
import { toSafeHref } from '../utils/safeUrl';

interface VerificationRegistryPanelProps {
  lang?: 'en' | 'nl';
  filterCategory?: VerificationCategory | 'all';
  onSyncDocumentStatus?: (docId: string, nextStatus: DocumentStatus, note: string) => void;
}

const STATUS_META: Record<
  VerificationStatus,
  { en: string; nl: string; badgeClass: string }
> = {
  pending_delivery: {
    en: 'Pending delivery',
    nl: 'Wacht op verstrekking',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  unverified: {
    en: 'Unverified',
    nl: 'Nog te verifiëren',
    badgeClass: 'border-stone-300 bg-stone-100 text-stone-800',
  },
  verified: {
    en: 'Verified',
    nl: 'Geverifieerd',
    badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  disputed: {
    en: 'Disputed',
    nl: 'Betwist / tegenstrijdig',
    badgeClass: 'border-red-300 bg-red-50 text-red-900',
  },
};

function sanitizeSafeUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 240);
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return '';
}

export const VerificationRegistryPanel: React.FC<VerificationRegistryPanelProps> = ({
  lang = 'en',
  filterCategory = 'all',
  onSyncDocumentStatus,
}) => {
  const en = lang === 'en';
  const { user, signingIn, authError, signIn, signOut } = useFirebaseAuth();

  const [records, setRecords] = useState<Record<string, StoredVerificationRecord>>(() =>
    loadLocalVerifications(lang)
  );
  const [cloudRecords, setCloudRecords] = useState<Record<string, StoredVerificationRecord>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<VerificationStatus>('unverified');
  const [draftRef, setDraftRef] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(VERIFICATION_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore private browsing quota limits
    }
  }, [records]);

  useEffect(() => {
    if (!user) {
      setCloudRecords({});
      return;
    }
    const q = query(
      collection(db, 'dossierVerifications'),
      where('visibility', '==', 'shared'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, StoredVerificationRecord> = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          const ts = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate().toISOString() : new Date().toISOString();
          next[docSnap.id] = {
            recordId: docSnap.id,
            ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
            status: data.status as VerificationStatus,
            referenceCode: typeof data.referenceCode === 'string' ? data.referenceCode : '',
            sourceUrl: typeof data.sourceUrl === 'string' ? data.sourceUrl : '',
            verifierLabel: typeof data.verifierLabel === 'string' ? data.verifierLabel : '',
            note: typeof data.note === 'string' ? data.note : '',
            updatedAtIso: ts,
            syncedFromCloud: true,
          };
        });
        setCloudRecords(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'dossierVerifications');
        } catch (wrapped) {
          setErrorNotice(
            en
              ? 'Could not sync verification ledger from cloud; showing local state.'
              : 'Kon verificatieregister niet uit de cloud laden; lokale status getoond.'
          );
          console.warn(wrapped);
        }
      }
    );
    return () => unsub();
  }, [user, en]);

  const mergedMap = useMemo(() => {
    const out: Record<string, StoredVerificationRecord> = { ...records };
    for (const [id, cloud] of Object.entries(cloudRecords)) {
      out[id] = cloud;
    }
    return out;
  }, [records, cloudRecords]);

  const visibleItems = useMemo(() => {
    if (filterCategory === 'all') return DOSSIER_VERIFICATION_ITEMS;
    return DOSSIER_VERIFICATION_ITEMS.filter((item) => item.category === filterCategory);
  }, [filterCategory]);

  const stats = useMemo(() => {
    let verified = 0;
    let disputed = 0;
    let pending = 0;
    for (const item of visibleItems) {
      const st = mergedMap[item.recordId]?.status ?? item.defaultStatus;
      if (st === 'verified') verified += 1;
      else if (st === 'disputed') disputed += 1;
      else pending += 1;
    }
    return { verified, disputed, pending };
  }, [visibleItems, mergedMap]);

  const startEdit = (recordId: string) => {
    const current = mergedMap[recordId];
    if (!current) return;
    setEditingId(recordId);
    setDraftStatus(current.status);
    setDraftRef(current.referenceCode);
    setDraftUrl(current.sourceUrl);
    setDraftLabel(current.verifierLabel);
    setDraftNote(current.note);
    setStatusNotice(null);
    setErrorNotice(null);
  };

  const handleSave = async (recordId: string) => {
    setErrorNotice(null);
    setStatusNotice(null);

    const trimmedUrl = draftUrl.trim();
    if (trimmedUrl && !sanitizeSafeUrl(trimmedUrl)) {
      setErrorNotice(
        en
          ? 'Evidence URL must start with /assets/ or https://.'
          : 'Bewijslink moet beginnen met /assets/ of https://.'
      );
      return;
    }

    const cleanStatus = draftStatus;
    const cleanRef = draftRef.trim().slice(0, 120);
    const cleanUrl = sanitizeSafeUrl(trimmedUrl);
    const cleanLabel = (draftLabel.trim() || (en ? 'Owner review' : 'Eigenarencontrole')).slice(0, 48);
    const cleanNote = draftNote.trim().slice(0, 500);
    const nowIso = new Date().toISOString();

    const localEntry: StoredVerificationRecord = {
      recordId,
      ownerUid: user?.uid,
      status: cleanStatus,
      referenceCode: cleanRef,
      sourceUrl: cleanUrl,
      verifierLabel: cleanLabel,
      note: cleanNote,
      updatedAtIso: nowIso,
      syncedFromCloud: Boolean(user),
    };

    setRecords((prev) => ({
      ...prev,
      [recordId]: localEntry,
    }));

    if (onSyncDocumentStatus && recordId.startsWith('doc-')) {
      onSyncDocumentStatus(recordId, mapVerificationToDocumentStatus(cleanStatus), cleanNote);
    }

    if (!user) {
      setEditingId(null);
      setStatusNotice(
        en
          ? 'Saved locally in your browser. Sign in with Google to sync with neighbors.'
          : 'Lokaal opgeslagen in uw browser. Log in met Google om te synchroniseren met buren.'
      );
      return;
    }

    setSavingId(recordId);
    const existingCloud = cloudRecords[recordId];
    const docRef = doc(db, 'dossierVerifications', recordId);

    try {
      if (existingCloud) {
        await updateDoc(docRef, {
          status: cleanStatus,
          referenceCode: cleanRef,
          sourceUrl: cleanUrl,
          verifierLabel: cleanLabel,
          note: cleanNote,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          recordId,
          ownerUid: user.uid,
          status: cleanStatus,
          referenceCode: cleanRef,
          sourceUrl: cleanUrl,
          verifierLabel: cleanLabel,
          note: cleanNote,
          visibility: 'shared',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setEditingId(null);
      setStatusNotice(
        en
          ? 'Verification status published to shared dossier registry.'
          : 'Verificatiestatus gedeeld in het gezamenlijke dossierregister.'
      );
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          existingCloud ? OperationType.UPDATE : OperationType.CREATE,
          `dossierVerifications/${recordId}`
        );
      } catch {
        setErrorNotice(
          en
            ? 'Saved locally, but cloud update requires the original contributor or admin.'
            : 'Lokaal opgeslagen, maar wijzigen in de cloud vereist de oorspronkelijke indiener of beheerder.'
        );
      }
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
            <FileCheck2 className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            <span>
              {en
                ? 'Source Verification & Evidence Ledger'
                : 'Bronverificatie- & Bewijsregister'}
            </span>
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-stone-600">
            {en
              ? 'Track verification of KvK extracts, JVB FY2024 accounts, valuation €4,906.36, Hageman 10079, and the Art. 5:126 BW inspection records. Log official reference numbers and source links.'
              : 'Volg de verificatie van KvK-uittreksels, jaarrekening JVB 2024, taxatie € 4.906,36, Hageman 10079 en de art. 5:126 BW-bescheiden. Leg referentienummers en brondocumenten vast.'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {user ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-950">
              <Cloud className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span className="font-medium">
                {en ? 'Synced ledger' : 'Gesynchroniseerd'}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-800 hover:bg-stone-50"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>{en ? 'Sign out' : 'Uitloggen'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1E3A8A]/30 bg-[#1E3A8A]/5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A]/10 disabled:opacity-60"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {signingIn
                  ? en
                    ? 'Connecting...'
                    : 'Verbinden...'
                  : en
                    ? 'Sign in with Google to Sync'
                    : 'Inloggen met Google voor sync'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-3 rounded-md border border-stone-200 bg-stone-50 p-3 text-center text-xs">
        <div>
          <span className="font-mono text-base font-bold text-emerald-800">{stats.verified}</span>
          <p className="text-[11px] text-stone-600">{en ? 'Verified' : 'Geverifieerd'}</p>
        </div>
        <div>
          <span className="font-mono text-base font-bold text-red-800">{stats.disputed}</span>
          <p className="text-[11px] text-stone-600">{en ? 'Disputed' : 'Betwist'}</p>
        </div>
        <div>
          <span className="font-mono text-base font-bold text-amber-800">{stats.pending}</span>
          <p className="text-[11px] text-stone-600">
            {en ? 'Pending / Unverified' : 'Open / Te verifiëren'}
          </p>
        </div>
      </div>

      {(statusNotice || errorNotice || authError) && (
        <div
          className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
            errorNotice || authError
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {errorNotice || authError ? (
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{errorNotice || authError || statusNotice}</span>
        </div>
      )}

      <div className="divide-y divide-stone-200 rounded-md border border-stone-200">
        {visibleItems.map((item) => {
          const rec = mergedMap[item.recordId];
          const meta = STATUS_META[rec.status];
          const isEditing = editingId === item.recordId;
          const lockedByOtherOwner =
            Boolean(user) && Boolean(rec.syncedFromCloud) && Boolean(rec.ownerUid) && rec.ownerUid !== user?.uid;

          return (
            <div key={item.recordId} className="space-y-3 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-stone-500">
                      {item.code}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {en ? meta.en : meta.nl}
                    </span>
                    {rec.syncedFromCloud ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700">
                        <Cloud className="h-3 w-3" aria-hidden="true" />
                        <span>{en ? 'Cloud' : 'Cloud'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-stone-400">
                        <CloudOff className="h-3 w-3" aria-hidden="true" />
                        <span>{en ? 'Local' : 'Lokaal'}</span>
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-stone-900">
                    {en ? item.titleEn : item.titleNl}
                  </h4>
                  <p className="text-[11px] text-stone-500">{en ? item.basisEn : item.basisNl}</p>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                  {(() => {
                    const safeHref = toSafeHref(rec.sourceUrl);
                    if (!safeHref) return null;
                    return (
                      <a
                        href={safeHref.startsWith('/assets/') ? assetUrl(safeHref) : safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>{en ? 'Source' : 'Bron'}</span>
                      </a>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingId(null) : startEdit(item.recordId))}
                    className="cursor-pointer rounded border border-stone-300 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
                  >
                    {isEditing
                      ? en
                        ? 'Cancel'
                        : 'Annuleer'
                      : en
                        ? 'Update status'
                        : 'Status bijwerken'}
                  </button>
                </div>
              </div>

              {!isEditing ? (
                <div className="rounded bg-stone-50 px-3 py-2 text-xs text-stone-700 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-stone-500">
                    <span>
                      <strong>{en ? 'Ref:' : 'Ref:'}</strong> {rec.referenceCode || '—'}
                    </span>
                    <span>·</span>
                    <span>
                      <strong>{en ? 'Tag:' : 'Label:'}</strong> {rec.verifierLabel || '—'}
                    </span>
                  </div>
                  <p className="leading-relaxed text-stone-700">{rec.note}</p>
                </div>
              ) : (
                <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/40 p-3.5 text-xs">
                  {lockedByOtherOwner && (
                    <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      {en
                        ? 'Note: this cloud record was created by another verified owner. Your changes save locally unless you are a dossier admin.'
                        : 'Let op: dit cloudrecord is door een andere eigenaar aangemaakt. Wijzigingen worden lokaal opgeslagen tenzij u beheerder bent.'}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block space-y-1 font-medium text-stone-700">
                      <span>{en ? 'Verification Status' : 'Verificatiestatus'}</span>
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value as VerificationStatus)}
                        className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                      >
                        <option value="pending_delivery">{en ? STATUS_META.pending_delivery.en : STATUS_META.pending_delivery.nl}</option>
                        <option value="unverified">{en ? STATUS_META.unverified.en : STATUS_META.unverified.nl}</option>
                        <option value="verified">{en ? STATUS_META.verified.en : STATUS_META.verified.nl}</option>
                        <option value="disputed">{en ? STATUS_META.disputed.en : STATUS_META.disputed.nl}</option>
                      </select>
                    </label>

                    <label className="block space-y-1 font-medium text-stone-700">
                      <span>{en ? 'KvK / Filing Reference' : 'KvK- / Stukreferentie'}</span>
                      <input
                        type="text"
                        maxLength={120}
                        value={draftRef}
                        onChange={(e) => setDraftRef(e.target.value)}
                        placeholder="KvK 85147850 / Ref..."
                        className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                      />
                    </label>

                    <label className="block space-y-1 font-medium text-stone-700">
                      <span>{en ? 'Reviewer Unit / Tag' : 'Woning / Controleur'}</span>
                      <input
                        type="text"
                        maxLength={48}
                        value={draftLabel}
                        onChange={(e) => setDraftLabel(e.target.value)}
                        placeholder={en ? 'e.g. Unit 23-1' : 'bijv. Nr. 23-1'}
                        className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 font-medium text-stone-700">
                    <span>
                      {en
                        ? 'Evidence URL (/assets/... or https://...)'
                        : 'Bewijslink (/assets/... of https://...)'}
                    </span>
                    <input
                      type="text"
                      maxLength={240}
                      value={draftUrl}
                      onChange={(e) => setDraftUrl(e.target.value)}
                      placeholder="/assets/aistudio/... or https://..."
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-stone-900"
                    />
                  </label>

                  <label className="block space-y-1 font-medium text-stone-700">
                    <span>{en ? 'Verification Finding / Note' : 'Bevinding / Controle-notitie'}</span>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                    />
                  </label>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="cursor-pointer rounded border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                    >
                      {en ? 'Cancel' : 'Annuleren'}
                    </button>
                    <button
                      type="button"
                      disabled={savingId === item.recordId}
                      onClick={() => void handleSave(item.recordId)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#172D6E] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {savingId === item.recordId
                          ? en
                            ? 'Saving...'
                            : 'Opslaan...'
                          : en
                            ? 'Save Verification'
                            : 'Verificatie opslaan'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
