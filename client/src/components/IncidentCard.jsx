/**
 * @file client/src/components/IncidentCard.jsx
 * @description Priority board and list card showing incident triage level,
 * location, waiting duration, people affected, assigned teams, and quick actions.
 */

import { Link } from 'react-router-dom';
import {
  BellRing,
  Clock,
  Flame,
  MapPin,
  ShieldAlert,
  Users,
} from 'lucide-react';
import TriageBadge from './TriageBadge';
import StatusBadge from './StatusBadge';
import {
  formatIncidentType,
  formatWaitDuration,
  TRIAGE_META,
} from '../utils/constants';

/**
 * Render an accessible, colour-coded incident card.
 *
 * @param {object} props - Component props.
 * @param {object} props.incident - Incident object from the API.
 * @param {boolean} [props.isCoordinator=false] - Show coordinator alert/ack actions.
 * @param {Function} [props.onAcknowledge] - Callback to acknowledge a RED alert.
 * @returns {JSX.Element} Incident card component.
 */
export default function IncidentCard({
  incident,
  isCoordinator = false,
  onAcknowledge,
}) {
  const meta = TRIAGE_META[incident.triageLevel] || TRIAGE_META.yellow;
  const isUnackedRed =
    isCoordinator &&
    incident.status !== 'Resolved' &&
    incident.triageLevel === 'red' &&
    !incident.redAlertAcknowledged;

  return (
    <div
      className={`rounded-xl border bg-slate-900/95 p-5 transition-all hover:border-slate-600 ${
        meta.borderClass
      } ${
        isUnackedRed
          ? 'animate-red-alert border-red-500/80 bg-red-950/20'
          : 'border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <TriageBadge level={incident.triageLevel} score={incident.triageScore} />
          <StatusBadge status={incident.status} />
          {incident.canSpread && (
            <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-300">
              <Flame className="h-3 w-3" aria-hidden="true" />
              Spreading
            </span>
          )}
          {incident.hasVulnerablePeople && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-200">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Vulnerable
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            {incident.status === 'Resolved'
              ? 'Resolved'
              : `Waiting ${formatWaitDuration(incident.createdAt)}`}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <h3 className="text-base font-semibold text-white">
          {formatIncidentType(incident.type)}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-300">
          {incident.description}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
          <strong className="text-slate-200">{incident.location?.area}</strong>
          <span>— {incident.location?.address}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>{incident.peopleAffected} affected</span>
        </span>
      </div>

      {incident.assignedTeams?.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {incident.assignedTeams.map((team) => (
            <span
              key={team._id}
              className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-xs text-slate-200"
            >
              {team.name} ({team.type})
            </span>
          ))}
        </div>
      ) : (
        incident.suggestedTeamTypes?.length > 0 && (
          <p className="mt-3 text-xs text-slate-400">
            <span className="font-medium text-orange-300">Suggested teams: </span>
            {incident.suggestedTeamTypes.join(', ')}
          </p>
        )
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
        <Link
          to={`/incidents/${incident._id}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-orange-400"
        >
          {isCoordinator ? 'Manage & Dispatch' : 'View Details'}
        </Link>

        {isUnackedRed && onAcknowledge && (
          <button
            type="button"
            onClick={() => onAcknowledge(incident._id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/70 bg-red-600/30 px-3 py-1.5 text-xs font-semibold text-red-100 transition hover:bg-red-600/50"
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            Acknowledge RED Alert
          </button>
        )}
      </div>
    </div>
  );
}
