import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { NoticeFields } from '../types/dossier';
import {
  addWorkingDays,
  computeArt5130Deadline,
  daysBetween,
  formatDutchDate,
  formatShortDutchDate,
} from '../utils/deadlines';

interface TimelineCalendarProps {
  fields: NoticeFields;
  onUpdateField: <K extends keyof NoticeFields>(key: K, value: NoticeFields[K]) => void;
}

export const TimelineCalendar: React.FC<TimelineCalendarProps> = ({ fields, onUpdateField }) => {
  const [copiedKey, setCopiedKey] = useState<'rappel' | 'tweede-alv' | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.08,
        delayChildren: prefersReducedMotion ? 0 : 0.04,
      },
    },
  };

  const itemVariants = {
    hidden: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.38,
        ease: [0.22, 1, 0.36, 1] as const,
      },
    },
  };

  const responseDeadline = addWorkingDays(fields.sendDate, 5);
  const art5130 = computeArt5130Deadline(fields.alvDate);
  const todayIso = new Date().toISOString().slice(0, 10);

  const daysUntil5126 = daysBetween(todayIso, responseDeadline);
  const daysUntil5130 = daysBetween(todayIso, art5130.effectiveDate);

  const rappelDraft = `Onderwerp: Rappel inzake ALV ${formatShortDutchDate(
    fields.alvDate
  )} | Verstreken termijn ex art. 5:126 BW – Aanzegging verzoekschrift ex art. 5:130 BW

${fields.salutation}

Bij e-mail van ${formatDutchDate(
    fields.sendDate
  )} heb ik u beiden formeel gesommeerd om binnen 5 werkdagen (uiterlijk ${formatDutchDate(
    responseDeadline
  )}) de aldaar gespecificeerde bescheiden ex artikel 5:126 BW aan mij te verstrekken, waaronder de ondertekende presentielijst bij opening, alle volmachten inclusief ontvangsttijdstip, de gespecificeerde stemtellingen en het bewijs van uw beider vertegenwoordigingsbevoegdheid namens ${
    fields.managerEntity
  }.

Nu de gestelde termijn ongebruikt is verstreken (althans de rechtsgeldigheid van het quorum en de vertegenwoordiging niet is aangetoond), stel ik vast dat u in verzuim verkeert en dat de ALV van ${formatDutchDate(
    fields.alvDate
  )} geen rechtsgeldige besluiten heeft voortgebracht.

Ik sommeer u thans uiterlijk binnen 48 uur schriftelijk te bevestigen dat de voorgenomen besluiten — waaronder het besluit inzake de ${
    fields.agendaFocus
  } — niet worden uitgevoerd en dat per omgaande een Tweede ALV wordt uitgeschreven. Bij gebreke daarvan dien ik zonder nadere aankondiging een verzoekschrift tot nietigverklaring c.q. vernietiging in bij de ${
    fields.courtName
  } vóór ommekomst van de wettelijke vervaltermijn ex artikel 5:130 lid 2 BW (${formatDutchDate(
    art5130.effectiveDate
  )}), met vordering tot veroordeling van de VvE in de proceskosten.

Met vriendelijke groet,
${fields.senderName}
${fields.senderUnit}`;

  const tweedeAlvDraft = `Onderwerp: Vordering tot bijeenroepen Tweede ALV | Nietigheid besluiten ALV ${formatShortDutchDate(
    fields.alvDate
  )}

${fields.salutation}

Verwijzend naar mijn ingebrekestelling van ${formatDutchDate(
    fields.sendDate
  )} verzoek en sommeer ik u beiden hierbij — mede met het oog op de waarborging van een rechtsgeldige besluitvorming over de ${
    fields.agendaFocus
  } — om per omgaande conform het reglement van splitsing een nieuwe (Tweede) Algemene Ledenvergadering uit te schrijven, met inachtneming van de geldende oproepingstermijn en tijdige verstrekking van de volledige vergaderstukken en volmachtregistratie vóór opening.

Graag ontvang ik uiterlijk binnen twee werkdagen de uitnodiging voor deze Tweede ALV.

Met vriendelijke groet,
${fields.senderName}
${fields.senderUnit}`;

  const copyDraft = async (key: 'rappel' | 'tweede-alv', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const milestones = [
    {
      index: '01',
      title: 'Algemene Ledenvergadering (ALV)',
      date: fields.alvDate,
      legalRef: 'Aanvang vervaltermijn art. 5:130 lid 2 BW',
      detail:
        'Datum waarop de vergadering plaatsvond en de omstreden besluiten zijn gepresenteerd.',
      urgency: 'Historisch ijkpunt',
    },
    {
      index: '02',
      title: 'Verzending ingebrekestelling ex art. 5:126 BW',
      date: fields.sendDate,
      legalRef: 'Aanvang 5-werkdagentermijn',
      detail:
        'Datum waarop de formele sommatie tot afgifte van presentielijst, volmachten, stemtellingen en KvK-bevoegdheid wordt verzonden.',
      urgency: 'Start sommatie',
    },
    {
      index: '03',
      title: 'Uiterste reactiedatum beheerder (5 werkdagen)',
      date: responseDeadline,
      legalRef: 'Verzuim ex art. 5:126 BW',
      detail:
        'Exclusief weekenden en erkende feestdagen (Kerst/Nieuwjaar). Na deze datum is direct een rappel of verzoekschrift gerechtvaardigd.',
      urgency:
        daysUntil5126 >= 0
          ? `Nog ${daysUntil5126} dagen vanaf vandaag`
          : `${Math.abs(daysUntil5126)} dagen verstreken`,
    },
    {
      index: '04',
      title: 'Fatale vervaltermijn verzoekschrift Kantonrechter',
      date: art5130.effectiveDate,
      legalRef: art5130.extendedByAtw
        ? `Art. 5:130 lid 2 BW + Algemene Termijnenwet (van ${formatShortDutchDate(
            art5130.rawDate
          )})`
        : 'Art. 5:130 lid 2 BW (1 maand)',
      detail: art5130.extendedByAtw
        ? `De kalendertermijn van 1 maand valt op ${formatDutchDate(
            art5130.rawDate
          )} (weekend/feestdag) en schuift op grond van de Algemene Termijnenwet door naar maandag ${formatDutchDate(
            art5130.effectiveDate
          )}. Dien uit voorzorg vóór ${formatShortDutchDate(art5130.rawDate)} in.`
        : 'Een verzoek tot vernietiging ex art. 5:130 BW moet uiterlijk op deze dag bij de griffie van de Rechtbank Amsterdam zijn ingediend.',
      urgency:
        daysUntil5130 >= 0
          ? `Fatale termijn · nog ${daysUntil5130} dagen`
          : 'Termijn verstreken',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editable Anchor Dates */}
      <section className="rounded-lg border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Wettelijke en processuele termijnbewaking
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Automatische berekening met Nederlandse werkdagen, feestdagen en de Algemene Termijnenwet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="block space-y-1 text-xs font-medium text-stone-700">
              <span>Datum ALV</span>
              <input
                type="date"
                value={fields.alvDate}
                onChange={(e) => onUpdateField('alvDate', e.target.value)}
                className="block rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-stone-700">
              <span>Verzenddatum brief</span>
              <input
                type="date"
                value={fields.sendDate}
                onChange={(e) => onUpdateField('sendDate', e.target.value)}
                className="block rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Chronological Timeline */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
      >
        {milestones.map((m) => (
          <motion.div
            key={m.index}
            variants={itemVariants}
            className="grid grid-cols-1 gap-4 p-6 md:grid-cols-12 md:items-start"
          >
            <div className="md:col-span-3 space-y-1">
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <span className="font-mono font-medium text-stone-900">{m.index}.</span>
                <span>{m.urgency}</span>
              </div>
              <p className="font-mono text-sm font-medium tabular-nums text-[#1E3A8A]">
                {formatDutchDate(m.date)}
              </p>
            </div>

            <div className="md:col-span-9 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-stone-900">{m.title}</h3>
                <span aria-hidden="true" className="text-stone-400">
                  ·
                </span>
                <span className="text-xs font-medium text-stone-600">{m.legalRef}</span>
              </div>
              <p className="text-sm leading-relaxed text-stone-600">{m.detail}</p>
            </div>
          </motion.div>
        ))}
      </motion.section>

      {/* Escalation Drafts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-6 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-stone-900">
                Concept 1: Rappel na verstrijken 5 werkdagen
              </h3>
              <button
                type="button"
                onClick={() => copyDraft('rappel', rappelDraft)}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
              >
                {copiedKey === 'rappel' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                )}
                <span>{copiedKey === 'rappel' ? 'Gekopieerd' : 'Kopieer rappel'}</span>
              </button>
            </div>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-stone-200 bg-[#F8F7F4] p-4 font-[var(--font-serif)] text-xs leading-relaxed text-stone-800">
              {rappelDraft}
            </pre>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-6 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-stone-900">
                Concept 2: Sommatie uitschrijven Tweede ALV
              </h3>
              <button
                type="button"
                onClick={() => copyDraft('tweede-alv', tweedeAlvDraft)}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
              >
                {copiedKey === 'tweede-alv' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                )}
                <span>{copiedKey === 'tweede-alv' ? 'Gekopieerd' : 'Kopieer sommatie'}</span>
              </button>
            </div>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border border-stone-200 bg-[#F8F7F4] p-4 font-[var(--font-serif)] text-xs leading-relaxed text-stone-800">
              {tweedeAlvDraft}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
