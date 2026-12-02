/**
 * @file client/src/components/SummaryCards.jsx
 * @description Four high-contrast KPI summary cards displaying Active,
 * Critical (Red), Resolved incidents, and Free Response Teams.
 */

import { Activity, AlertOctagon, CheckCircle2, ShieldCheck } from 'lucide-react';

/**
 * Render summary KPI cards for command and reporter dashboards.
 *
 * @param {{ summary: { active: number, critical: number, resolved: number, freeTeams: number, totalTeams: number }, showTeams?: boolean }} props
 * @returns {JSX.Element} Grid of summary cards.
 */
export default function SummaryCards({ summary, showTeams = true }) {
  const cards = [
    {
      label: 'Active Incidents',
      value: summary?.active ?? 0,
      icon: Activity,
      accent: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    },
    {
      label: 'Critical (RED)',
      value: summary?.critical ?? 0,
      icon: AlertOctagon,
      accent: 'text-red-400 bg-red-500/10 border-red-500/40',
    },
    {
      label: 'Resolved',
      value: summary?.resolved ?? 0,
      icon: CheckCircle2,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    },
  ];

  if (showTeams) {
    cards.push({
      label: 'Free Response Teams',
      value: `${summary?.freeTeams ?? 0} / ${summary?.totalTeams ?? 0}`,
      icon: ShieldCheck,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    });
  }

  return (
    <div
      className={`grid gap-4 ${
        showTeams ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
      }`}
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-white">{card.value}</p>
            </div>
            <div className={`rounded-xl border p-3 ${card.accent}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
