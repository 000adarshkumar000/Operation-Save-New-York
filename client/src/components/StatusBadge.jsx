/**
 * @file client/src/components/StatusBadge.jsx
 * @description Accessible workflow status pill displaying icon + status label.
 */

import { CheckCircle, CircleDot, Radio, Truck } from 'lucide-react';
import { STATUS_META } from '../utils/constants';

const STATUS_ICONS = {
  Reported: Radio,
  Dispatched: Truck,
  'In Progress': CircleDot,
  Resolved: CheckCircle,
};

/**
 * Render a status pill for Reported, Dispatched, In Progress, or Resolved.
 *
 * @param {{ status: string }} props - Component props.
 * @returns {JSX.Element} Status badge element.
 */
export default function StatusBadge({ status }) {
  const style = STATUS_META[status] || STATUS_META.Reported;
  const Icon = STATUS_ICONS[status] || Radio;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
