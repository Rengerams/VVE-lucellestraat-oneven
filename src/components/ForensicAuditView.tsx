import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  ExternalLink,
  FileWarning,
  Printer,
  Scale,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { assetUrl } from '../utils/assetUrl';
import {
  ALV_CHECKLIST_ITEMS,
  ALV_CHECKLIST_ITEMS_NL,
  ALV_RECOMMENDATIONS,
  ALV_RECOMMENDATIONS_NL,
  CORPORATE_ENTITIES,
  CORPORATE_ENTITIES_NL,
  DECEPTION_COMPARISON,
  DECEPTION_COMPARISON_NL,
  DECEPTION_QUOTES,
  DECEPTION_QUOTES_NL,
  FINANCIAL_HIGHLIGHTS,
  FORENSIC_REPORT_META,
  NEGLIGENCE_TIMELINE,
  NEGLIGENCE_TIMELINE_NL,
  type AuditTimelineEvent,
  type CorporateBranch,
  type SourceRef,
} from '../data/forensicAuditData';
import { VerificationRegistryPanel } from './VerificationRegistryPanel';

const CHECKLIST_STORAGE_KEY = 'vve-alv-checklist-v1';

const CATEGORY_STYLE: Record<
  AuditTimelineEvent['category'],
  { en: string; nl: string; badge: string }
> = {
  inspection: {
    en: 'Inspection Right',
    nl: 'Inzagerecht',
    badge: 'bg-sky-100 text-sky-900 border-sky-300',
  },
  refusal: {
    en: 'Refusal',
    nl: 'Weigering',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  error: {
    en: 'Admin Error',
    nl: 'Beheerfout',
    badge: 'bg-orange-100 text-orange-900 border-orange-300',
  },
  pressure: {
    en: 'Pressure / Conduct',
    nl: 'Druk / Gedrag',
    badge: 'bg-red-100 text-red-900 border-red-300',
  },
  disclosure: {
    en: 'Record',
    nl: 'Vastlegging',
    badge: 'bg-stone-200 text-stone-800 border-stone-300',
  },
};

const BRANCH_LABELS_NL: Record<string, string> = {
  'Top UBO': 'Top-UBO',
  'Contractor Branch': 'Uitvoeringstak',
  'Management Branch': 'Beheertak',
};

const SourceBadge: React.FC<{ source: SourceRef }> = ({ source }) => {
  if (source.href) {
    return (
      <a
        href={assetUrl(source.href)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-900 hover:bg-blue-100"
      >
        <span>{source.label}</span>
        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      </a>
    );
  }
  return (
    <span className="inline-block rounded border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
      {source.label}
    </span>
  );
};

export const ForensicAuditView: React.FC<{
  onOpenSurvey?: () => void;
  lang?: 'en' | 'nl';
}> = ({ onOpenSurvey, lang = 'en' }) => {
  const en = lang === 'en';
  const [branchFilter, setBranchFilter] = useState<'all' | CorporateBranch>('all');
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore private-mode storage restrictions
    }
  }, [checkedIds]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const visibleEntities = useMemo(() => {
    if (branchFilter === 'all') return CORPORATE_ENTITIES;
    return CORPORATE_ENTITIES.filter(
      (e) => e.branch === 'ubo' || e.branch === branchFilter
    );
  }, [branchFilter]);

  const highlightLabels = en
    ? FINANCIAL_HIGHLIGHTS
    : [
        {
          value: '> € 10.000',
          label: 'Jaarlijkse beheervergoeding',
          detail: 'ca. 12% van totale VvE-begroting',
        },
        {
          value: '€ 110 / mnd',
          label: 'Eigenarenbijdrage',
          detail: 'ca. € 12/mnd aan beheerkosten',
        },
        {
          value: '100%',
          label: 'Gedeelde UBO-zeggenschap',
          detail: 'Robert Lucas over beide takken',
        },
        {
          value: '26 nov 2015',
          label: 'Oprichtingsakte',
          detail: 'Nr. 49661 · Notaris J.B. Heldoorn',
        },
      ];

  return (
    <div className="space-y-8 print:space-y-5">
      {/* Header + Print Handout Button */}
      <div className="rounded-lg border border-red-200 bg-white p-5 sm:p-6 print:border-stone-400">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider text-red-800">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {en
                  ? `Forensic Audit Report · ${FORENSIC_REPORT_META.reportDate}`
                  : `Feitenonderzoek & Bewijsrapport · ${FORENSIC_REPORT_META.reportDateNl}`}
              </span>
            </div>
            <h2 className="mt-2 font-[var(--font-display)] text-2xl font-medium text-stone-900 sm:text-3xl">
              {en
                ? FORENSIC_REPORT_META.title
                : 'Bewijsdossier: Belangenverstrengeling & Ontkenning door Jansen VvE Beheer B.V.'}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">
              {en ? (
                <>
                  Corporate audit of shared beneficial ownership (
                  <strong>conflict of interest</strong>), written denials, and governance failures
                  concerning <strong>{FORENSIC_REPORT_META.property}</strong>. Based on KvK /
                  Company.info extracts, Deed of Incorporation no. 49661, and written owner
                  correspondence.
                </>
              ) : (
                <>
                  Onderzoek naar gedeelde uiteindelijke zeggenschap (
                  <strong>belangenverstrengeling</strong>), schriftelijke ontkenningen en
                  bestuurlijke tekortkomingen bij <strong>{FORENSIC_REPORT_META.property}</strong>.
                  Gebaseerd op KvK- / Company.info-uittreksels, Oprichtingsakte nr. 49661 en
                  schriftelijke correspondentie.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex shrink-0 cursor-pointer items-center gap-2 self-start rounded-lg border border-stone-300 bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Print / PDF Handout' : 'Print / PDF-handout'}</span>
          </button>
        </div>

        {/* Key metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {highlightLabels.map((stat) => (
            <div
              key={stat.label}
              className="rounded-md border border-stone-200 bg-stone-50 p-3.5"
            >
              <p className="font-[var(--font-display)] text-xl font-semibold text-stone-900 sm:text-2xl">
                {stat.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-stone-800">{stat.label}</p>
              <p className="text-[11px] text-stone-500">{stat.detail}</p>
            </div>
          ))}
        </div>

        {/* Legal Scope & Fact vs. Assessment Disclaimer */}
        <div className="mt-4 space-y-1.5 rounded-md border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-stone-800">
          <p>
            <strong>{en ? 'Scope & Notice:' : 'Reikwijdte & Voorbehoud:'}</strong>{' '}
            {en
              ? FORENSIC_REPORT_META.factDisclaimer
              : 'Dit Formele Juridische Dossier is strikt gescheiden van het satirische 3D-spel. Feitelijke vaststellingen verwijzen naar KvK-stukken, aktes of letterlijke e-mails; juridische kwalificaties betreffen een voorbereidende beoordeling onder art. 2:9, 2:239, 2:240 en 5:126 BW voor de ALV.'}
          </p>
          <p className="text-stone-700">
            {en
              ? FORENSIC_REPORT_META.unitCountNote
              : 'Stemrechtnoot: VvE-notulen vermelden consistent “VvE Lucellestraat 1–35” met 721 statutaire stemmen. Controleer de exacte breukdelen altijd in de officiële Akte van Splitsing.'}
          </p>
        </div>
      </div>

      {/* Section 1: Dual-Branch UBO Org Chart */}
      <section className="space-y-4 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
              <Building2 className="h-5 w-5 text-stone-600" aria-hidden="true" />
              <span>
                {en
                  ? 'Dual-Branch Corporate Structure & Shared UBO'
                  : 'Dubbele Concernstructuur & Gedeelde UBO'}
              </span>
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              {en
                ? FORENSIC_REPORT_META.deedSummary
                : 'Oprichtingsakte (stuk 49661), verleden op 26 november 2015 voor notaris Johny Boy Heldoorn te Almere. Robert Lucas is onafgebroken enig aandeelhouder en bestuurder van Contalca Holding B.V., met de aantekening dat “hij zich naar buiten nooit als functionaris presenteerde”.'}
            </p>
          </div>
          <div
            className="no-print flex flex-wrap gap-1.5 shrink-0"
            role="group"
            aria-label={en ? 'Filter branch' : 'Filter concern-tak'}
          >
            {(
              [
                ['all', en ? 'All' : 'Alle'],
                ['contractor', en ? 'Contractor Branch' : 'Uitvoeringstak'],
                ['management', en ? 'Management Branch' : 'Beheertak'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBranchFilter(id)}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  branchFilter === id
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Tree Diagram */}
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 sm:p-6">
          <div className="mx-auto max-w-md rounded-md border-2 border-red-700 bg-red-50 px-4 py-3 text-center">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-red-800">
              {en
                ? '100% Sole Ultimate Beneficial Owner (UBO)'
                : '100% Enig Uiteindelijk Belanghebbende (UBO)'}
            </p>
            <p className="mt-0.5 text-base font-bold text-stone-950">Robert Lucas</p>
            <p className="text-xs text-stone-600">
              {en
                ? 'Born June 14, 1959 · Amsterdam · Ref. date 20-10-2025'
                : 'Geb. 14 juni 1959 · Amsterdam · Peildatum 20-10-2025'}
            </p>
          </div>

          <div className="mx-auto h-5 w-0.5 bg-stone-400" aria-hidden="true" />
          <div className="mx-auto hidden h-0.5 max-w-2xl bg-stone-400 md:block" aria-hidden="true" />

          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div
              className={`rounded-md border p-4 transition-opacity ${
                branchFilter === 'management' ? 'opacity-35' : 'opacity-100'
              } border-amber-300 bg-amber-50/70`}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-900">
                {en ? 'Contractor Branch (vendor / advisor)' : 'Uitvoeringstak (aannemer / adviseur)'}
              </p>
              <div className="mt-2 space-y-2 text-xs">
                <div className="rounded border border-amber-200 bg-white px-3 py-2">
                  <p className="font-semibold text-stone-900">Consilium B.V. (Almere)</p>
                  <p className="text-stone-600">
                    {en
                      ? 'Asset holding · 100% owned by Robert Lucas'
                      : 'Vermogensbeheer · 100% eigendom Robert Lucas'}
                  </p>
                </div>
                <div className="ml-4 space-y-1.5 border-l-2 border-amber-300 pl-3">
                  <div className="rounded border border-amber-300 bg-amber-100/80 px-3 py-2">
                    <p className="font-bold text-stone-950">Consilium Total Care B.V.</p>
                    <p className="text-stone-700">
                      {en
                        ? 'VvE contractor & installation advisor'
                        : 'VvE-aannemer & installatieadviseur'}
                    </p>
                  </div>
                  <div className="rounded border border-amber-200 bg-white px-3 py-1.5 text-stone-700">
                    Consilium T.I.T. Total Installation Technology B.V.
                  </div>
                  <div className="rounded border border-amber-200 bg-white px-3 py-1.5 text-stone-700">
                    Consilium Lease B.V. (Lemmer)
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`rounded-md border p-4 transition-opacity ${
                branchFilter === 'contractor' ? 'opacity-35' : 'opacity-100'
              } border-sky-300 bg-sky-50/70`}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-sky-900">
                {en ? 'Management Branch (VvE manager)' : 'Beheertak (VvE-beheerder)'}
              </p>
              <div className="mt-2 space-y-2 text-xs">
                <div className="rounded border border-sky-200 bg-white px-3 py-2">
                  <p className="font-semibold text-stone-900">Contalca Holding B.V. (Lemmer)</p>
                  <p className="text-stone-600">
                    {en
                      ? '100% Lucas · Director: R.H. Damen'
                      : '100% Lucas · Bestuurder: R.H. Damen'}
                  </p>
                </div>
                <div className="ml-4 space-y-1.5 border-l-2 border-sky-300 pl-3">
                  <div className="rounded border border-sky-200 bg-white px-3 py-1.5 text-stone-700">
                    Contoca B.V. → <strong>Cavides Holding B.V.</strong> (Cavera · KvK 64648656)
                  </div>
                  <div className="rounded border border-sky-300 bg-sky-100/80 px-3 py-2">
                    <p className="font-bold text-stone-950">Jansen VvE Beheer B.V.</p>
                    <p className="text-stone-700">
                      KvK 85147850 · Arnhem · G. Bolsenbroek &amp; R. Damen
                    </p>
                  </div>
                  <div className="rounded border border-sky-200 bg-white px-3 py-1.5 text-stone-700">
                    Cavera Property Management B.V. (KvK 73592110)
                  </div>
                  <div className="rounded border border-sky-200 bg-white px-3 py-1.5 text-stone-700">
                    VvE Beheer Viridis Nederland B.V. (KvK 63070057)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="space-y-2.5 md:hidden">
          {visibleEntities.map((row) => {
            const nl = !en ? CORPORATE_ENTITIES_NL[row.id] : undefined;
            const source = nl ? { ...row.source, label: nl.sourceLabel } : row.source;
            return (
              <div key={row.id} className="rounded-md border border-stone-200 bg-stone-50 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${
                      row.branch === 'ubo'
                        ? 'border-red-300 bg-red-50 text-red-900'
                        : row.branch === 'contractor'
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-sky-300 bg-sky-50 text-sky-900'
                    }`}
                  >
                    {en ? row.branchLabel : BRANCH_LABELS_NL[row.branchLabel] ?? row.branchLabel}
                  </span>
                  <span className="font-mono text-[10px] text-stone-500">
                    {nl?.locationAndKvk ?? row.locationAndKvk}
                  </span>
                </div>
                <p className="mt-2 font-semibold text-stone-900">{nl?.name ?? row.name}</p>
                <p className="mt-1 leading-relaxed text-stone-700">{nl?.role ?? row.role}</p>
                <div className="mt-2">
                  <SourceBadge source={source} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-md border border-stone-200 md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
              <tr>
                <th className="border-b border-stone-200 px-3.5 py-2.5">{en ? 'Branch' : 'Tak'}</th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Entity & KvK' : 'Entiteit & KvK'}
                </th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Role & Governance' : 'Rol & Bestuur'}
                </th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">{en ? 'Source' : 'Bron'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 bg-white">
              {visibleEntities.map((row) => {
                const nl = !en ? CORPORATE_ENTITIES_NL[row.id] : undefined;
                const source = nl ? { ...row.source, label: nl.sourceLabel } : row.source;
                return (
                  <tr key={row.id} className="align-top">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          row.branch === 'ubo'
                            ? 'border-red-300 bg-red-50 text-red-900'
                            : row.branch === 'contractor'
                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                            : 'border-sky-300 bg-sky-50 text-sky-900'
                        }`}
                      >
                        {en ? row.branchLabel : BRANCH_LABELS_NL[row.branchLabel] ?? row.branchLabel}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <p className="font-semibold text-stone-900">{nl?.name ?? row.name}</p>
                      <p className="font-mono text-[10px] text-stone-500">
                        {nl?.locationAndKvk ?? row.locationAndKvk}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5 leading-relaxed text-stone-700">
                      {nl?.role ?? row.role}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <SourceBadge source={source} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Documentary Proof of Written Denial */}
      <section className="space-y-4 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
            <FileWarning className="h-5 w-5 text-red-700" aria-hidden="true" />
            <span>
              {en
                ? 'Written Correspondence & UBO Comparison (Oct 30–31, 2022)'
                : 'Schriftelijke Ontkenning & UBO-Vergelijking (30–31 okt 2022)'}
            </span>
          </h3>
          <p className="mt-1 text-sm text-stone-600">
            {en
              ? 'Original Dutch statements are quoted verbatim alongside English translations for evidentiary precision.'
              : 'Originele Nederlandse verklaringen worden letterlijk geciteerd naast de juridische duiding.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <blockquote className="rounded-md border border-stone-200 bg-stone-50 p-4">
            <p className="font-mono text-[11px] font-semibold text-stone-500">
              {en ? DECEPTION_QUOTES.ownerQuery.date : DECEPTION_QUOTES_NL.ownerQuery.date}
            </p>
            <p className="mt-2 text-xs italic leading-relaxed text-stone-700">
              {DECEPTION_QUOTES.ownerQuery.original}
            </p>
            {en && (
              <p className="mt-2 border-t border-stone-200 pt-2 text-xs leading-relaxed text-stone-900">
                <strong>EN:</strong> {DECEPTION_QUOTES.ownerQuery.translation}
              </p>
            )}
            <footer className="mt-2 text-xs font-medium text-stone-600">
              — {en ? DECEPTION_QUOTES.ownerQuery.author : DECEPTION_QUOTES_NL.ownerQuery.author}
            </footer>
          </blockquote>
          <blockquote className="rounded-md border border-red-200 bg-red-50/70 p-4">
            <p className="font-mono text-[11px] font-semibold text-red-800">
              {en ? DECEPTION_QUOTES.managerReply.date : DECEPTION_QUOTES_NL.managerReply.date}
            </p>
            <p className="mt-2 text-xs italic leading-relaxed text-stone-800">
              {DECEPTION_QUOTES.managerReply.original}
            </p>
            {en && (
              <p className="mt-2 border-t border-red-200 pt-2 text-xs leading-relaxed text-stone-950">
                <strong>EN:</strong> {DECEPTION_QUOTES.managerReply.translation}
              </p>
            )}
            <footer className="mt-2 text-xs font-medium text-red-900">
              — {en ? DECEPTION_QUOTES.managerReply.author : DECEPTION_QUOTES_NL.managerReply.author}
            </footer>
          </blockquote>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="space-y-3 md:hidden">
          {DECEPTION_COMPARISON.map((row, i) => {
            const nl = !en ? DECEPTION_COMPARISON_NL[i] : undefined;
            const source = nl ? { ...row.source, label: nl.sourceLabel } : row.source;
            return (
              <div key={i} className="space-y-2 rounded-md border border-stone-200 bg-stone-50 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                    {nl?.evidenceType ?? row.evidenceType}
                  </span>
                  <SourceBadge source={source} />
                </div>
                <p className="italic text-stone-800">{nl?.claim ?? row.claim}</p>
                <p className="text-stone-700">
                  <strong>{en ? 'KvK record:' : 'KvK-feit:'}</strong>{' '}
                  {nl?.registryFact ?? row.registryFact}
                </p>
                <p className="font-medium text-red-900">
                  <strong>{en ? 'Analysis:' : 'Analyse:'}</strong>{' '}
                  {nl?.legalAnalysis ?? row.legalAnalysis}
                </p>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto rounded-md border border-stone-200 md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
              <tr>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Statement (Oct 31, 2022)' : 'Verklaring (31 okt 2022)'}
                </th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Verified KvK Record' : 'KvK-registerfeit'}
                </th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Governance Analysis' : 'Bestuurlijke analyse'}
                </th>
                <th className="border-b border-stone-200 px-3.5 py-2.5">
                  {en ? 'Basis & Source' : 'Grondslag & bron'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 bg-white">
              {DECEPTION_COMPARISON.map((row, i) => {
                const nl = !en ? DECEPTION_COMPARISON_NL[i] : undefined;
                const source = nl ? { ...row.source, label: nl.sourceLabel } : row.source;
                return (
                  <tr key={i} className="align-top">
                    <td className="px-3.5 py-3 italic text-stone-800">{nl?.claim ?? row.claim}</td>
                    <td className="px-3.5 py-3 text-stone-700">
                      {nl?.registryFact ?? row.registryFact}
                    </td>
                    <td className="px-3.5 py-3 font-medium text-red-900">
                      {nl?.legalAnalysis ?? row.legalAnalysis}
                    </td>
                    <td className="px-3.5 py-3 space-y-1.5">
                      <span className="inline-block rounded border border-stone-300 bg-stone-50 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                        {nl?.evidenceType ?? row.evidenceType}
                      </span>
                      <div>
                        <SourceBadge source={source} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2B: Live & Local Verification Registry for KvK / Accounts / 5:126 BW */}
      <VerificationRegistryPanel lang={lang} />

      {/* Section 3: Chronological Audit Timeline */}
      <section className="space-y-4 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <span>
              {en
                ? 'Chronological Correspondence Audit (Sep – Nov 2022)'
                : 'Chronologisch Correspondentie-overzicht (sep – nov 2022)'}
            </span>
          </h3>
          <p className="mt-1 text-sm text-stone-600">
            {en
              ? 'Contract inspection requests, letterhead IBAN/BIC defects, vendor disclosures, and the Google Review removal exchange.'
              : 'Verzoeken om contractinzage, IBAN/BIC-fouten op briefpapier, opgave onderhoudspartijen en het verzoek tot verwijderen van een Google Review.'}
          </p>
        </div>

        <ol className="relative space-y-4 border-l-2 border-stone-200 pl-5">
          {NEGLIGENCE_TIMELINE.map((ev) => {
            const style = CATEGORY_STYLE[ev.category];
            const nl = !en ? NEGLIGENCE_TIMELINE_NL[ev.id] : undefined;
            const source = nl ? { ...ev.source, label: nl.sourceLabel } : ev.source;
            return (
              <li key={ev.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-stone-500"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-stone-600">
                    {nl?.date ?? ev.date}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}
                  >
                    {en ? style.en : style.nl}
                  </span>
                  <SourceBadge source={source} />
                </div>
                <p className="mt-1 text-sm font-semibold text-stone-900">{nl?.title ?? ev.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-stone-700">
                  {nl?.summary ?? ev.summary}
                </p>
                {ev.quote && (
                  <blockquote className="mt-2 rounded border-l-2 border-stone-400 bg-stone-50 px-3 py-2 text-xs text-stone-800">
                    <p className="italic">{ev.quote}</p>
                    {en && ev.translation && (
                      <p className="mt-1 text-stone-700">
                        <strong>EN:</strong> {ev.translation}
                      </p>
                    )}
                    {ev.quoteAuthor && (
                      <span className="mt-1 block font-medium text-stone-600">
                        — {ev.quoteAuthor}
                      </span>
                    )}
                  </blockquote>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Section 4: Recommended ALV Action Plan + Interactive Proxy & Readiness Checklist */}
      <section className="space-y-5 rounded-lg border border-stone-200 bg-white p-5 sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 font-[var(--font-display)] text-xl font-medium text-stone-900">
            <Scale className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <span>
              {en
                ? 'Recommended Action Plan for Board & ALV'
                : 'Aanbevolen Actieplan voor Bestuur & ALV'}
            </span>
          </h3>
          <p className="mt-1 text-sm text-stone-600">
            {en
              ? 'Four actionable steps grounded in Dutch Civil Code governance standards.'
              : 'Vier concrete stappen gebaseerd op Boek 2 en Boek 5 van het Burgerlijk Wetboek.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ALV_RECOMMENDATIONS.map((rec) => {
            const nl = !en ? ALV_RECOMMENDATIONS_NL[rec.number] : undefined;
            return (
              <div
                key={rec.number}
                className="rounded-md border border-stone-200 bg-stone-50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-stone-500">
                    {en ? `STEP ${rec.number}` : `STAP ${rec.number}`}
                  </span>
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                    {nl?.legalTag ?? rec.legalTag}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-semibold text-stone-900">
                  {nl?.title ?? rec.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {nl?.description ?? rec.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Interactive ALV Readiness & Proxy Checklist */}
        <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-stone-900">
                {en
                  ? 'ALV Proxy & Meeting Readiness Checklist'
                  : 'ALV Volmacht- & Voorbereidingschecklist'}
              </h4>
              <p className="text-xs text-stone-600">
                {en
                  ? 'Saved locally in your browser so owners can bring verified points to the meeting.'
                  : 'Lokaal opgeslagen in uw browser voor controle tijdens de vergadering.'}
              </p>
            </div>
            <span className="rounded border border-blue-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-blue-900">
              {checkedIds.length} / {ALV_CHECKLIST_ITEMS.length} {en ? 'ready' : 'gereed'}
            </span>
          </div>

          <ul className="mt-3 space-y-2">
            {ALV_CHECKLIST_ITEMS.map((item) => {
              const checked = checkedIds.includes(item.id);
              const nl = !en ? ALV_CHECKLIST_ITEMS_NL[item.id] : undefined;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 rounded-md border p-3 text-left transition-colors ${
                      checked
                        ? 'border-emerald-300 bg-emerald-50/80'
                        : 'border-stone-200 bg-white hover:bg-stone-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
                    )}
                    <span>
                      <span
                        className={`block text-xs font-semibold ${
                          checked ? 'text-emerald-950 line-through' : 'text-stone-900'
                        }`}
                      >
                        {nl?.label ?? item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-stone-600">
                        {nl?.detail ?? item.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="border-t border-stone-200 pt-3 font-mono text-[11px] text-stone-500">
          {en ? 'Source dates:' : 'Brondata:'}{' '}
          {en ? FORENSIC_REPORT_META.extractionDates : FORENSIC_REPORT_META.extractionDatesNl}
        </p>
      </section>

      {onOpenSurvey && (
        <section className="no-print flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <div>
            <p className="text-sm font-semibold text-stone-900">
              {en
                ? 'Collect real feedback from Lucellestraat 1–35 owners'
                : 'Verzamel echte stemmen van eigenaren Lucellestraat 1–35'}
            </p>
            <p className="mt-0.5 text-xs text-stone-700">
              {en
                ? 'Open the satirical Owner Poll to gather real neighbor input before the ALV (with an official parody excuse from Team VvE Managers).'
                : 'Open de satirische Eigenarenpeiling om live input van buren te verzamelen vóór de ALV.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSurvey}
            className="shrink-0 cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-stone-950 hover:bg-amber-300"
          >
            {en ? 'Open Owner Poll' : 'Open Eigenarenpeiling'}
          </button>
        </section>
      )}
    </div>
  );
};
