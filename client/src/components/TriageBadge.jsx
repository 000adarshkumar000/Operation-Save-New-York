/**
 * @file client/src/components/TriageBadge.jsx
 * @description Accessible colour-coded triage badge pairing distinct hues with
 * explicit level labels and semantic icons so triage severity is never conveyed
 * by colour alone.
 */

import { AlertOctagon, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { TRIAGE_META } from '../utils/constants';

const TRIAGE_ICONS = {
  red: AlertOctagon,
  orange: AlertTriangle,
  yellow: Clock,
  green: CheckCircle2,
};

/**
 * Render an accessible triage badge for red, orange, yellow, or green levels.
 *
 * @param {{ level: string, score?: number, compact?: boolean }} props - Component props.
 * @returns {JSX.Element} Styled badge element.
 */
export default function TriageBadge({ level, score, compact = false }) {
  const meta = TRIAGE_META[level] || TRIAGE_META.yellow;
  const Icon = TRIAGE_ICONS[level] || Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide ${meta.badgeClass}`}
      title={meta.description}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
      {typeof score === 'number' && !compact && (
        <span className="ml-0.5 opacity-80 font-medium">({score})</span>
      )}
    </span>
  );
}
