import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { QuorumCalculation } from '../types/dossier';

interface QuorumCalculatorProps {
  calc: QuorumCalculation;
  onChange: (next: QuorumCalculation) => void;
  lang?: 'en' | 'nl';
}

export const QuorumCalculator: React.FC<QuorumCalculatorProps> = ({
  calc,
  onChange,
  lang = 'en',
}) => {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const en = lang === 'en';

  const requiredQuorumVotes = Math.ceil((calc.totalVotes * calc.quorumPercentage) / 100);

  const presentWithout = calc.presentAtOpeningWithoutLargeOwner;
  const presentWith = Math.min(calc.totalVotes, presentWithout + calc.largeOwnerVotes);

  const quorumMetWithout = presentWithout >= requiredQuorumVotes;
  const quorumMetWith = presentWith >= requiredQuorumVotes;

  const pctWithout =
    calc.totalVotes > 0 ? ((presentWithout / calc.totalVotes) * 100).toFixed(1) : '0.0';
  const pctWith =
    calc.totalVotes > 0 ? ((presentWith / calc.totalVotes) * 100).toFixed(1) : '0.0';

  const votesForWith =
    calc.votesForWithout + (calc.largeOwnerVoteChoice === 'voor' ? calc.largeOwnerVotes : 0);
  const votesAgainstWith =
    calc.votesAgainstWithout + (calc.largeOwnerVoteChoice === 'tegen' ? calc.largeOwnerVotes : 0);
  const votesBlankWith =
    calc.votesBlankWithout + (calc.largeOwnerVoteChoice === 'blanco' ? calc.largeOwnerVotes : 0);
  const votesAbstainWith =
    calc.votesAbstainWithout +
    (calc.largeOwnerVoteChoice === 'onthouding' ? calc.largeOwnerVotes : 0);

  const validVotesWithout = calc.votesForWithout + calc.votesAgainstWithout;
  const validVotesWith = votesForWith + votesAgainstWith;

  const approvedWithout = validVotesWithout > 0 && calc.votesForWithout > calc.votesAgainstWithout;
  const approvedWith = validVotesWith > 0 && votesForWith > votesAgainstWith;

  const updateNumber = (key: keyof QuorumCalculation, raw: string) => {
    let parsed = Number.parseInt(raw || '0', 10) || 0;
    if (key === 'totalVotes') {
      parsed = Math.max(1, parsed);
    } else if (key === 'quorumPercentage') {
      parsed = Math.min(100, Math.max(1, parsed));
    } else {
      parsed = Math.max(0, parsed);
    }
    onChange({ ...calc, [key]: parsed });
  };

  const summaryBlock = en
    ? `Quorum & Vote Count Verification (ALV 9 Dec 2026)
- Total VvE votes: ${calc.totalVotes}
- Statutory quorum required (${calc.quorumPercentage}%): ${requiredQuorumVotes} votes
- Present at opening (excl. large owner): ${presentWithout} votes (${pctWithout}%) -> Quorum ${
        quorumMetWithout ? 'MET' : 'NOT MET'
      }
- Vote tally excl. large owner: ${calc.votesForWithout} for / ${
        calc.votesAgainstWithout
      } against / ${calc.votesBlankWithout} blank / ${calc.votesAbstainWithout} abstain
- Large-owner proxy counted afterward (${calc.largeOwnerVotes} votes, choice: ${
        calc.largeOwnerVoteChoice
      }): total ${presentWith} votes (${pctWith}%) -> ${votesForWith} for / ${votesAgainstWith} against`
    : `Controleberekening quorum & stemverhouding (ALV 9 december 2026)
- Totaal stemmen in de VvE: ${calc.totalVotes}
- Statutair vereist quorum (${calc.quorumPercentage}%): ${requiredQuorumVotes} stemmen
- Bij opening aanwezig (zonder grooteigenaar): ${presentWithout} stemmen (${pctWithout}%) -> Quorum ${
        quorumMetWithout ? 'WEL' : 'NIET'
      } behaald
- Stemuitslag zonder grooteigenaar: ${calc.votesForWithout} voor / ${
        calc.votesAgainstWithout
      } tegen / ${calc.votesBlankWithout} blanco / ${calc.votesAbstainWithout} onthoudingen
- Naderhand verwerkte volmacht grooteigenaar (${calc.largeOwnerVotes} stemmen, stem: ${
        calc.largeOwnerVoteChoice
      }): totaal ${presentWith} stemmen (${pctWith}%) -> ${votesForWith} voor / ${votesAgainstWith} tegen`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryBlock);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Input Parameters */}
      <section className="lg:col-span-5 rounded-lg border border-stone-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            {en ? 'Fractional Shares & Vote Input' : 'Invoer breukdelen & stemverhouding'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            {en
              ? 'Simulate the demanded dual vote count (with and without the large owner) once Jansen VvE Beheer B.V. delivers the attendance sheet and vote tallies.'
              : 'Reken de gevorderde dubbele stemtelling (mét en zonder de grooteigenaar) door zodra Jansen VvE Beheer B.V. de presentielijst en stemtelling verstrekt.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>{en ? 'Total VvE votes' : 'Totaal VvE-stemmen'}</span>
            <input
              type="number"
              min={1}
              value={calc.totalVotes}
              onChange={(e) => updateNumber('totalVotes', e.target.value)}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>{en ? 'Statutory quorum (%)' : 'Statutair quorum (%)'}</span>
            <input
              type="number"
              min={1}
              max={100}
              value={calc.quorumPercentage}
              onChange={(e) => updateNumber('quorumPercentage', e.target.value)}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>{en ? 'Large-owner votes' : 'Stemmen grooteigenaar'}</span>
            <input
              type="number"
              min={0}
              value={calc.largeOwnerVotes}
              onChange={(e) => updateNumber('largeOwnerVotes', e.target.value)}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-stone-700">
            <span>{en ? 'Present at opening (excl.)' : 'Aanwezig bij opening (excl.)'}</span>
            <input
              type="number"
              min={0}
              value={calc.presentAtOpeningWithoutLargeOwner}
              onChange={(e) => updateNumber('presentAtOpeningWithoutLargeOwner', e.target.value)}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
            />
          </label>
        </div>

        <div className="border-t border-stone-200 pt-4 space-y-3">
          <h3 className="text-xs font-semibold text-stone-900">
            {en
              ? 'Remaining owners vote (without large owner)'
              : 'Stemming overige eigenaren (zonder grooteigenaar)'}
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block space-y-1 text-xs text-stone-600">
              <span>{en ? 'For' : 'Voor'}</span>
              <input
                type="number"
                min={0}
                value={calc.votesForWithout}
                onChange={(e) => updateNumber('votesForWithout', e.target.value)}
                className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs text-stone-600">
              <span>{en ? 'Against' : 'Tegen'}</span>
              <input
                type="number"
                min={0}
                value={calc.votesAgainstWithout}
                onChange={(e) => updateNumber('votesAgainstWithout', e.target.value)}
                className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs text-stone-600">
              <span>{en ? 'Blank' : 'Blanco'}</span>
              <input
                type="number"
                min={0}
                value={calc.votesBlankWithout}
                onChange={(e) => updateNumber('votesBlankWithout', e.target.value)}
                className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs text-stone-600">
              <span>{en ? 'Abstain' : 'Onthouding'}</span>
              <input
                type="number"
                min={0}
                value={calc.votesAbstainWithout}
                onChange={(e) => updateNumber('votesAbstainWithout', e.target.value)}
                className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
              />
            </label>
          </div>
        </div>

        <label className="block space-y-1 text-xs font-medium text-stone-700">
          <span>
            {en
              ? 'Large-owner vote direction (processed afterward)'
              : 'Stemrichting grooteigenaar (naderhand verwerkt)'}
          </span>
          <select
            value={calc.largeOwnerVoteChoice}
            onChange={(e) =>
              onChange({
                ...calc,
                largeOwnerVoteChoice: e.target.value as QuorumCalculation['largeOwnerVoteChoice'],
              })
            }
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-900 focus:border-[#1E3A8A] focus:outline-none"
          >
            <option value="voor">
              {en
                ? 'In favor of proposal (insurance payout)'
                : 'Voor het voorstel (verzekeringsuitkering)'}
            </option>
            <option value="tegen">{en ? 'Against proposal' : 'Tegen het voorstel'}</option>
            <option value="blanco">{en ? 'Blank' : 'Blanco'}</option>
            <option value="onthouding">{en ? 'Abstention' : 'Onthouding'}</option>
          </select>
        </label>
      </section>

      {/* Comparison Matrix & Export */}
      <section className="lg:col-span-7 space-y-6">
        <div className="rounded-lg border border-stone-200 bg-white overflow-hidden">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="text-base font-semibold text-stone-900">
              {en
                ? 'Comparison: At Opening vs. With Large-Owner Proxy'
                : 'Vergelijkend overzicht: bij opening vs. met volmacht grooteigenaar'}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {en ? 'Statutory quorum required:' : 'Statutair vereist quorum:'}{' '}
              {requiredQuorumVotes} {en ? 'of' : 'van'} {calc.totalVotes}{' '}
              {en ? 'votes' : 'stemmen'} ({calc.quorumPercentage}%).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-[#F8F7F4] text-stone-600">
                <tr>
                  <th className="px-6 py-3 font-medium">{en ? 'Criterion' : 'Criterium'}</th>
                  <th className="px-6 py-3 text-right font-medium">
                    {en ? 'At opening (excl.)' : 'Bij opening (zonder)'}
                  </th>
                  <th className="px-6 py-3 text-right font-medium">
                    {en ? 'Afterward (with large owner)' : 'Naderhand (met grooteigenaar)'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                <tr>
                  <td className="px-6 py-3.5 font-medium text-stone-900">
                    {en ? 'Represented votes' : 'Vertegenwoordigde stemmen'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {presentWithout} ({pctWithout}%)
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {presentWith} ({pctWith}%)
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 font-medium text-stone-900">
                    {en ? 'Statutory quorum' : 'Statutair quorum'}
                  </td>
                  <td
                    className={`px-6 py-3.5 text-right font-medium ${
                      quorumMetWithout ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {quorumMetWithout
                      ? en
                        ? 'Met'
                        : 'Behaald'
                      : en
                      ? 'Not met (invalid opening)'
                      : 'Niet behaald (ongeldige opening)'}
                  </td>
                  <td
                    className={`px-6 py-3.5 text-right font-medium ${
                      quorumMetWith ? 'text-emerald-800' : 'text-red-800'
                    }`}
                  >
                    {quorumMetWith
                      ? en
                        ? 'Met (via large owner)'
                        : 'Behaald (via grooteigenaar)'
                      : en
                      ? 'Not met'
                      : 'Niet behaald'}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 text-stone-700">
                    {en ? 'Votes For' : 'Stemmen Voor'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {calc.votesForWithout}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {votesForWith}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 text-stone-700">
                    {en ? 'Votes Against' : 'Stemmen Tegen'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {calc.votesAgainstWithout}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-900">
                    {votesAgainstWith}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3.5 text-stone-700">
                    {en ? 'Blank / Abstentions' : 'Blanco / Onthoudingen'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-600">
                    {calc.votesBlankWithout} / {calc.votesAbstainWithout}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-stone-600">
                    {votesBlankWith} / {votesAbstainWith}
                  </td>
                </tr>
                <tr className="bg-[#F8F7F4]">
                  <td className="px-6 py-3.5 font-semibold text-stone-900">
                    {en ? 'Legal effect of resolution' : 'Rechtsgevolg besluitvorming'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-medium text-stone-900">
                    {!quorumMetWithout
                      ? en
                        ? 'Void / voidable (no quorum)'
                        : 'Nietig / vernietigbaar (geen quorum)'
                      : approvedWithout
                      ? en
                        ? 'Adopted'
                        : 'Aangenomen'
                      : en
                      ? 'Rejected'
                      : 'Verworpen'}
                  </td>
                  <td className="px-6 py-3.5 text-right font-medium text-stone-900">
                    {!quorumMetWith
                      ? en
                        ? 'Void / voidable (no quorum)'
                        : 'Nietig / vernietigbaar (geen quorum)'
                      : approvedWith
                      ? en
                        ? 'Presented as approved'
                        : 'Gepresenteerd als goedgekeurd'
                      : en
                      ? 'Rejected'
                      : 'Verworpen'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-stone-200 bg-white p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-stone-900">
              {en
                ? 'Summary for petition / reply'
                : 'Samenvatting voor verzoekschrift / reactie'}
            </h3>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap shrink-0 hover:bg-stone-50"
            >
              {copiedSummary ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
              )}
              <span>
                {copiedSummary
                  ? en
                    ? 'Copied'
                    : 'Gekopieerd'
                  : en
                  ? 'Copy calculation'
                  : 'Kopieer berekening'}
              </span>
            </button>
          </div>
          <pre className="whitespace-pre-wrap rounded-md border border-stone-200 bg-[#F8F7F4] p-4 font-mono text-xs leading-relaxed text-stone-800">
            {summaryBlock}
          </pre>
        </div>
      </section>
    </div>
  );
};
