import React, { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { CorrespondenceLogEntry, DocumentStatus, RequestedDocument } from '../types/dossier';
import { formatShortDutchDate } from '../utils/deadlines';

interface DocumentsTrackerProps {
  documents: RequestedDocument[];
  onUpdateDocument: (id: string, patch: Partial<RequestedDocument>) => void;
  logs: CorrespondenceLogEntry[];
  onAddLog: (entry: Omit<CorrespondenceLogEntry, 'id'>) => void;
  onDeleteLog: (id: string) => void;
}

const STATUS_OPTIONS: { value: DocumentStatus; label: string }[] = [
  { value: 'openstaand', label: 'Openstaand' },
  { value: 'deels', label: 'Deels ontvangen' },
  { value: 'ontvangen', label: 'Volledig ontvangen' },
  { value: 'geweigerd', label: 'Geweigerd / Ontbreekt' },
];

const STATUS_TEXT_STYLE: Record<DocumentStatus, string> = {
  openstaand: 'text-amber-800',
  deels: 'text-amber-800',
  ontvangen: 'text-emerald-800',
  geweigerd: 'text-red-800',
};

export const DocumentsTracker: React.FC<DocumentsTrackerProps> = ({
  documents,
  onUpdateDocument,
  logs,
  onAddLog,
  onDeleteLog,
}) => {
  const [filter, setFilter] = useState<'alle' | DocumentStatus>('alle');
  const [query, setQuery] = useState('');

  const [newLogDate, setNewLogDate] = useState('2026-12-14');
  const [newLogDirection, setNewLogDirection] = useState<CorrespondenceLogEntry['direction']>('Inkomend');
  const [newLogCounterparty, setNewLogCounterparty] = useState('');
  const [newLogSummary, setNewLogSummary] = useState('');

  const filteredDocs = documents.filter((doc) => {
    const matchesStatus = filter === 'alle' || doc.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      doc.title.toLowerCase().includes(q) ||
      doc.description.toLowerCase().includes(q) ||
      doc.completenessNotes.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const receivedCount = documents.filter((d) => d.status === 'ontvangen').length;
  const openCount = documents.filter((d) => d.status === 'openstaand' || d.status === 'deels').length;
  const refusedCount = documents.filter((d) => d.status === 'geweigerd').length;

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogSummary.trim()) return;
    onAddLog({
      date: newLogDate,
      direction: newLogDirection,
      counterparty: newLogCounterparty.trim() || 'Jansen VvE Beheer B.V.',
      summary: newLogSummary.trim(),
    });
    setNewLogCounterparty('');
    setNewLogSummary('');
  };

  return (
    <div className="space-y-8">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs text-stone-500">Gevorderde bescheiden</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-stone-900">
            {documents.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-stone-500">Volledig ontvangen</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-emerald-800">
            {receivedCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-stone-500">Openstaand / incompleet</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-amber-800">
            {openCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-stone-500">Geweigerd / ontbreekt</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-red-800">
            {refusedCount}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-200/70 p-1">
          <button
            type="button"
            onClick={() => setFilter('alle')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              filter === 'alle'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Alle ({documents.length})
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === opt.value
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Zoek in bescheiden..."
            className="w-64 rounded-lg border border-stone-300 bg-white py-2 pr-3 pl-9 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none"
          />
        </label>
      </div>

      {/* Requested Documents List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-lg border border-stone-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-stone-900">Geen bescheiden gevonden</p>
          <p className="mt-1 text-xs text-stone-500">
            Pas het statusfilter of de zoekterm aan om de 5:126 BW-stukken weer te geven.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('alle');
              setQuery('');
            }}
            className="mt-4 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            Toon alle bescheiden
          </button>
        </div>
      ) : (
        <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {filteredDocs.map((doc) => (
            <div key={doc.id} className="p-6 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono font-medium text-stone-900">{doc.code}.</span>
                    <span>{doc.legalBasis}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium ${STATUS_TEXT_STYLE[doc.status]}`}>
                      {STATUS_OPTIONS.find((o) => o.value === doc.status)?.label}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-stone-900">{doc.title}</h3>
                  <p className="max-w-3xl text-sm leading-relaxed text-stone-600">{doc.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <label className="block space-y-1 text-xs text-stone-500">
                    <span>Status</span>
                    <select
                      value={doc.status}
                      onChange={(e) =>
                        onUpdateDocument(doc.id, { status: e.target.value as DocumentStatus })
                      }
                      className="block rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs text-stone-500">
                    <span>Ontvangstdatum</span>
                    <input
                      type="date"
                      value={doc.receivedAt}
                      onChange={(e) => onUpdateDocument(doc.id, { receivedAt: e.target.value })}
                      className="block rounded-md border border-stone-300 bg-white px-3 py-1.5 font-mono text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1 text-xs text-stone-500">
                <span>Controle- & bewijsnotitie (voor verzoekschrift / reactie)</span>
                <input
                  type="text"
                  value={doc.completenessNotes}
                  onChange={(e) => onUpdateDocument(doc.id, { completenessNotes: e.target.value })}
                  className="w-full rounded-md border border-stone-200 bg-[#F8F7F4] px-3 py-2 text-xs text-stone-800 focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </label>
            </div>
          ))}
        </div>
      )}

      {/* Correspondence & Evidence Log */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start pt-2">
        <div className="lg:col-span-7 rounded-lg border border-stone-200 bg-white">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="text-sm font-semibold text-stone-900">
              Dossierlogboek & bewijschronologie
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Vastlegging van mededelingen ter vergadering, verzendingen en reacties van de beheerder.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-[#F8F7F4] text-stone-500">
                <tr>
                  <th className="px-6 py-3 font-medium">Datum</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Betrokkene</th>
                  <th className="px-4 py-3 font-medium">Samenvatting</th>
                  <th className="px-4 py-3 text-right font-medium">Actie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-stone-50/70">
                    <td className="px-6 py-3.5 font-mono tabular-nums whitespace-nowrap text-stone-900">
                      {formatShortDutchDate(entry.date)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-stone-700">
                      {entry.direction}
                    </td>
                    <td className="px-4 py-3.5 text-stone-700">{entry.counterparty}</td>
                    <td className="px-4 py-3.5 text-stone-700 leading-relaxed">{entry.summary}</td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLog(entry.id)}
                        aria-label="Verwijder logregel"
                        className="inline-flex items-center justify-center rounded p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={handleLogSubmit}
          className="lg:col-span-5 rounded-lg border border-stone-200 bg-white p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-stone-900">Gebeurtenis vastleggen</h3>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs font-medium text-stone-700">
              <span>Datum</span>
              <input
                type="date"
                value={newLogDate}
                onChange={(e) => setNewLogDate(e.target.value)}
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-stone-700">
              <span>Type</span>
              <select
                value={newLogDirection}
                onChange={(e) =>
                  setNewLogDirection(e.target.value as CorrespondenceLogEntry['direction'])
                }
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              >
                <option value="Inkomend">Inkomend</option>
                <option value="Uitgaand">Uitgaand</option>
                <option value="Notitie">Notitie</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>Afzender / Ontvanger</span>
            <input
              type="text"
              value={newLogCounterparty}
              onChange={(e) => setNewLogCounterparty(e.target.value)}
              placeholder="Geert Bolsenbroek / T. Soomers"
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>Korte omschrijving</span>
            <textarea
              rows={3}
              required
              value={newLogSummary}
              onChange={(e) => setNewLogSummary(e.target.value)}
              placeholder="Bijv. Reactie ontvangen zonder tijdstempel van de volmacht..."
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#172D6E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Toevoegen aan dossierlogboek</span>
          </button>
        </form>
      </section>
    </div>
  );
};
