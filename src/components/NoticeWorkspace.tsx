import React, { useState } from 'react';
import { Check, Copy, Edit3, Eye, Mail, Printer, RotateCcw } from 'lucide-react';
import { LEGAL_REFERENCES, TEXT_IMPROVEMENTS } from '../data/dossierData';
import { NoticeFields } from '../types/dossier';
import { addWorkingDays, formatDutchDate } from '../utils/deadlines';

interface NoticeWorkspaceProps {
  fields: NoticeFields;
  appliedFixIds: string[];
  onToggleFix: (fixId: string) => void;
  onApplyAllFixes: () => void;
  onUpdateField: <K extends keyof NoticeFields>(key: K, value: NoticeFields[K]) => void;
  onResetDefaults: () => void;
  composedText: string;
  lang?: 'en' | 'nl';
}

export const NoticeWorkspace: React.FC<NoticeWorkspaceProps> = ({
  fields,
  appliedFixIds,
  onToggleFix,
  onApplyAllFixes,
  onUpdateField,
  onResetDefaults,
  composedText,
  lang = 'en',
}) => {
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [copied, setCopied] = useState(false);
  const en = lang === 'en';

  const responseDeadline = addWorkingDays(fields.sendDate, 5);
  const allFixesApplied = appliedFixIds.length === TEXT_IMPROVEMENTS.length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(composedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const mailtoHref = `mailto:${encodeURIComponent(fields.recipientEmails)}?subject=${encodeURIComponent(
    fields.subject
  )}&body=${encodeURIComponent(composedText)}`;

  return (
    <div className="space-y-6">
      {/* Workspace Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-1 rounded-lg bg-stone-200/70 p-1">
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'preview'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Letter Preview' : 'Briefweergave'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'edit'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Edit Text' : 'Tekst bewerken'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            )}
            <span>{copied ? (en ? 'Copied' : 'Gekopieerd') : en ? 'Copy Text' : 'Kopieer tekst'}</span>
          </button>

          <a
            href={mailtoHref}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Mail className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            <span>{en ? 'Open in Email' : 'Open in e-mail'}</span>
          </a>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <Printer className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            <span>{en ? 'Print / PDF' : 'Afdrukken / PDF'}</span>
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-stone-600 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-200/60 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{en ? 'Reset Original' : 'Herstel origineel'}</span>
          </button>
        </div>
      </div>

      {/* Asymmetric 70/30 Editorial Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Main Document Column */}
        <div className="lg:col-span-8">
          {mode === 'preview' ? (
            <article className="print-sheet rounded-lg border border-stone-200 bg-white p-8 sm:p-12">
              <div className="max-w-[68ch] space-y-6">
                {en && (
                  <p className="no-print rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                    The formal notice below stays in legally binding Dutch (Art. 5:126 / 5:130 BW) for Dutch VvE correspondence and Subdistrict Court filing.
                  </p>
                )}
                <header className="space-y-3 border-b border-stone-200 pb-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono tabular-nums">
                      {en ? 'Sent:' : 'Verzenddatum:'} {formatDutchDate(fields.sendDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {en ? 'Response deadline:' : 'Reactietermijn:'} {formatDutchDate(responseDeadline)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{en ? 'Under Art. 5:126 BW' : 'Ex art. 5:126 BW'}</span>
                  </div>

                  <h1 className="font-[var(--font-display)] text-2xl sm:text-[28px] leading-snug font-medium text-stone-900 text-balance">
                    {fields.subject}
                  </h1>

                  <dl className="grid grid-cols-1 gap-2 pt-2 text-xs text-stone-600 sm:grid-cols-2">
                    <div>
                      <dt className="font-medium text-stone-500">{en ? 'Sender' : 'Afzender'}</dt>
                      <dd className="text-stone-900">
                        {fields.senderName} ({fields.senderUnit})
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-stone-500">
                        {en ? 'Corporate Managing Entity' : 'Betrokken rechtspersoon-bestuurder'}
                      </dt>
                      <dd className="text-stone-900">{fields.managerEntity}</dd>
                    </div>
                  </dl>
                </header>

                <div className="space-y-5 font-[var(--font-serif)] text-[16px] leading-[1.72] text-stone-800">
                  <p className="font-medium text-stone-900">{fields.salutation}</p>

                  <p>{fields.introParagraph}</p>

                  <p>{fields.legalBasisParagraph}</p>

                  <section className="space-y-4 pt-2">
                    <h2 className="font-[var(--font-sans)] text-base font-semibold tracking-tight text-stone-900">
                      Formeel verzoek ex artikel 5:126 BW
                    </h2>
                    <p>
                      Op grond van artikel 5:126 BW (inzagerecht van appartementseigenaren in de
                      boeken en bescheiden van de VvE) sommeer ik u beiden mij binnen 5 werkdagen na
                      heden (uiterlijk{' '}
                      <span className="font-semibold text-stone-900">
                        {formatDutchDate(responseDeadline)}
                      </span>
                      ) de volgende bescheiden digitaal per e-mail te verstrekken:
                    </p>

                    <ol className="space-y-3.5 border-t border-b border-stone-200 py-5 pl-5 list-decimal marker:font-[var(--font-mono)] marker:text-xs marker:text-stone-500">
                      <li>
                        <span className="font-semibold text-stone-900">{fields.item1Title}:</span>{' '}
                        {fields.item1Body}
                      </li>
                      <li>
                        <span className="font-semibold text-stone-900">{fields.item2Title}:</span>{' '}
                        {fields.item2Body}
                      </li>
                      <li>
                        <span className="font-semibold text-stone-900">{fields.item3Title}:</span>{' '}
                        {fields.item3Body}
                      </li>
                      <li>
                        <span className="font-semibold text-stone-900">{fields.item4Title}:</span>{' '}
                        {fields.item4Body}
                      </li>
                    </ol>
                  </section>

                  <section className="space-y-4 pt-2">
                    <h2 className="font-[var(--font-sans)] text-base font-semibold tracking-tight text-stone-900">
                      Aanzegging en vervolgstappen
                    </h2>
                    <p>{fields.escalationPara1}</p>
                    <p>{fields.escalationPara2}</p>
                  </section>

                  <footer className="pt-4 text-stone-900">
                    <p>Met vriendelijke groet,</p>
                    <p className="mt-3 font-semibold">{fields.senderName}</p>
                    <p className="text-sm text-stone-600">{fields.senderUnit}</p>
                  </footer>
                </div>
              </div>
            </article>
          ) : (
            <form
              onSubmit={(e) => e.preventDefault()}
              className="space-y-6 rounded-lg border border-stone-200 bg-white p-6 sm:p-8"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                  <span>{en ? 'Notice send date' : 'Verzenddatum ingebrekestelling'}</span>
                  <input
                    type="date"
                    value={fields.sendDate}
                    onChange={(e) => onUpdateField('sendDate', e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                  <span>
                    {en
                      ? 'Recipient email address(es) (for mailto)'
                      : 'E-mailadres(sen) geadresseerden (voor mailto)'}
                  </span>
                  <input
                    type="text"
                    placeholder={
                      en
                        ? 'e.g. g.bolsenbroek@..., t.soomers@...'
                        : 'bijv. g.bolsenbroek@..., t.soomers@...'
                    }
                    value={fields.recipientEmails}
                    onChange={(e) => onUpdateField('recipientEmails', e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                <span>{en ? 'Subject' : 'Onderwerp'}</span>
                <input
                  type="text"
                  value={fields.subject}
                  onChange={(e) => onUpdateField('subject', e.target.value)}
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                <span>{en ? 'Salutation' : 'Aanhef'}</span>
                <input
                  type="text"
                  value={fields.salutation}
                  onChange={(e) => onUpdateField('salutation', e.target.value)}
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                <span>{en ? 'Meeting observations' : 'Constatering ter vergadering'}</span>
                <textarea
                  rows={3}
                  value={fields.introParagraph}
                  onChange={(e) => onUpdateField('introParagraph', e.target.value)}
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                <span>
                  {en
                    ? 'Legal basis (nullity / voidability)'
                    : 'Juridische kwalificatie (nietigheid / vernietigbaarheid)'}
                </span>
                <textarea
                  rows={3}
                  value={fields.legalBasisParagraph}
                  onChange={(e) => onUpdateField('legalBasisParagraph', e.target.value)}
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>

              <div className="space-y-4 border-t border-stone-200 pt-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  {en ? 'Requested records (Art. 5:126 BW)' : 'Opgevraagde bescheiden (art. 5:126 BW)'}
                </h3>

                {(en
                  ? ([
                      ['item1Title', 'item1Body', '1. Attendance sheet'],
                      ['item2Title', 'item2Body', '2. Proxies & receipt timestamp'],
                      ['item3Title', 'item3Body', '3. Vote tallies'],
                      ['item4Title', 'item4Body', '4. Signing & representation authority'],
                    ] as const)
                  : ([
                      ['item1Title', 'item1Body', '1. Presentielijst'],
                      ['item2Title', 'item2Body', '2. Volmachten en ontvangstbewijs'],
                      ['item3Title', 'item3Body', '3. Stemtellingen'],
                      ['item4Title', 'item4Body', '4. Vertegenwoordigingsbevoegdheid'],
                    ] as const)
                ).map(([titleKey, bodyKey, label]) => (
                  <div key={titleKey} className="space-y-2">
                    <label className="block text-xs font-medium text-stone-700">{label}</label>
                    <input
                      type="text"
                      value={fields[titleKey]}
                      onChange={(e) => onUpdateField(titleKey, e.target.value)}
                      className="w-full rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={fields[bodyKey]}
                      onChange={(e) => onUpdateField(bodyKey, e.target.value)}
                      className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-4 border-t border-stone-200 pt-4">
                <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                  <span>{en ? 'Notice of invalidity' : 'Aanzegging ongeldigheid'}</span>
                  <textarea
                    rows={3}
                    value={fields.escalationPara1}
                    onChange={(e) => onUpdateField('escalationPara1', e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5 text-xs font-medium text-stone-700">
                  <span>
                    {en
                      ? 'Second AGM & Subdistrict Court summons'
                      : 'Sommatie Tweede ALV & Kantonrechter'}
                  </span>
                  <textarea
                    rows={3}
                    value={fields.escalationPara2}
                    onChange={(e) => onUpdateField('escalationPara2', e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                  />
                </label>
              </div>
            </form>
          )}
        </div>

        {/* Margin Column: Editorial Audit & Statutory Grounds */}
        <aside className="no-print space-y-6 lg:col-span-4">
          <section className="rounded-lg border border-stone-200 bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-stone-900">
                  {en ? 'Editorial & Legal Audit' : 'Redactie- en rechtsaudit'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {en
                    ? 'Three textual and procedural-law refinements for your draft notice.'
                    : 'Drie tekstuele en procesrechtelijke aanscherpingen op uw conceptbrief.'}
                </p>
              </div>
            </div>

            {!allFixesApplied && (
              <button
                type="button"
                onClick={onApplyAllFixes}
                className="w-full rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#172D6E] whitespace-nowrap"
              >
                {en ? 'Apply all 3 corrections' : 'Pas alle 3 correcties toe'}
              </button>
            )}

            <div className="divide-y divide-stone-200">
              {TEXT_IMPROVEMENTS.map((item) => {
                const isApplied = appliedFixIds.includes(item.id);
                return (
                  <div key={item.id} className="py-4 first:pt-1 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-stone-900">{item.label}</span>
                      <span className="text-stone-500">{item.category}</span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <p className="text-stone-500 line-through">{item.originalSnippet}</p>
                      <p className="font-medium text-emerald-800">{item.improvedSnippet}</p>
                    </div>

                    <p className="text-xs leading-relaxed text-stone-600">{item.explanation}</p>

                    <button
                      type="button"
                      onClick={() => onToggleFix(item.id)}
                      className={`mt-1 inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        isApplied
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      {isApplied
                        ? en
                          ? 'Correction active (reset)'
                          : 'Correctie actief (herstel origineel)'
                        : en
                        ? 'Apply correction'
                        : 'Pas correctie toe'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg border border-stone-200 bg-white p-6 space-y-4">
            <h2 className="text-sm font-semibold text-stone-900">
              {en ? 'Statutory Framework' : 'Wettelijk kader'}
            </h2>
            <dl className="divide-y divide-stone-200">
              {LEGAL_REFERENCES.map((ref) => (
                <div key={ref.article} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                  <dt className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-[#1E3A8A]">{ref.article}</span>
                    <span aria-hidden="true" className="text-stone-400">
                      ·
                    </span>
                    <span className="font-medium text-stone-900">{ref.title}</span>
                  </dt>
                  <dd className="text-xs leading-relaxed text-stone-600">{ref.summary}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
};
