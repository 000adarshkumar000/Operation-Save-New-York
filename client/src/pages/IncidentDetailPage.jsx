/**
 * @file client/src/pages/IncidentDetailPage.jsx
 * @description Detailed incident command view supporting role-gated actions:
 * coordinator triage level override, suggested team matching, conflict-free
 * free-team assignment, responder/coordinator status progression, and audit
 * history timeline.
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import TriageBadge from '../components/TriageBadge';
import StatusBadge from '../components/StatusBadge';
import {
  formatIncidentType,
  formatWaitDuration,
  INCIDENT_STATUSES,
} from '../utils/constants';
import { getDefaultRouteForRole } from '../components/ProtectedRoute';

/**
 * Render the Incident Detail & Dispatch Management page.
 *
 * @returns {JSX.Element} Incident detail page.
 */
export default function IncidentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [teamRec, setTeamRec] = useState(null);
  const [teams, setTeams] = useState([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [overrideLevel, setOverrideLevel] = useState('');
  const [overrideNote, setOverrideNote] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');

  const isCoordinator = user?.role === 'coordinator';
  const isResponder = user?.role === 'responder';

  const loadData = useCallback(async () => {
    setError('');
    try {
      const requests = [api.get(`/incidents/${id}`)];
      if (isCoordinator) {
        requests.push(api.get('/teams'));
      }
      const [incRes, teamsRes] = await Promise.all(requests);
      setIncident(incRes.data.incident);
      setTeamRec(incRes.data.teamRecommendation);
      setOverrideLevel(incRes.data.incident.triageLevel);
      if (teamsRes) {
        setTeams(teamsRes.data.teams || []);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, isCoordinator]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleTeamSelect = (teamId) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((x) => x !== teamId) : [...prev, teamId]
    );
  };

  const handleAssignTeams = async () => {
    if (selectedTeamIds.length === 0) {
      addToast('Select at least one free team to dispatch.', 'warning');
      return;
    }
    setBusyAction(true);
    try {
      await api.post(`/incidents/${id}/assign`, { teamIds: selectedTeamIds });
      addToast('Response teams dispatched successfully!', 'success');
      setSelectedTeamIds([]);
      await loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
      await loadData();
    } finally {
      setBusyAction(false);
    }
  };

  const handleOverrideTriage = async (e) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      await api.patch(`/incidents/${id}/triage`, {
        triageLevel: overrideLevel,
        note: overrideNote,
      });
      addToast(`Triage level updated to ${overrideLevel.toUpperCase()}.`, 'success');
      setOverrideNote('');
      await loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleStatusUpdate = async (nextStatus) => {
    setBusyAction(true);
    try {
      await api.patch(`/incidents/${id}/status`, {
        status: nextStatus,
        note: statusNote,
      });
      addToast(
        nextStatus === 'Resolved'
          ? 'Incident resolved and assigned teams freed!'
          : `Status updated to ${nextStatus}.`,
        'success'
      );
      setStatusNote('');
      await loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAcknowledge = async () => {
    setBusyAction(true);
    try {
      await api.patch(`/incidents/${id}/acknowledge`);
      addToast('RED alert acknowledged.', 'success');
      await loadData();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-slate-900" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-900" />
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(getDefaultRouteForRole(user?.role))}
          className="inline-flex items-center gap-2 text-sm text-orange-400 hover:text-orange-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </button>
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-6 text-red-200">
          {error || 'Incident could not be loaded.'}
        </div>
      </div>
    );
  }

  const assignedIds = new Set(
    (incident.assignedTeams || []).map((t) => t._id || t)
  );
  const suggestedSet = new Set(incident.suggestedTeamTypes || []);

  // Sort recommended free teams first so coordinators see ideal matches immediately.
  const sortedTeams = [...teams].sort((a, b) => {
    const aFree = a.status === 'free' ? 0 : 1;
    const bFree = b.status === 'free' ? 0 : 1;
    if (aFree !== bFree) return aFree - bFree;

    const aRec = suggestedSet.has(a.type) ? 0 : 1;
    const bRec = suggestedSet.has(b.type) ? 0 : 1;
    if (aRec !== bRec) return aRec - bRec;

    return a.name.localeCompare(b.name);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(getDefaultRouteForRole(user?.role))}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Board
        </button>

        {isCoordinator &&
          incident.triageLevel === 'red' &&
          incident.status !== 'Resolved' &&
          !incident.redAlertAcknowledged && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleAcknowledge}
              className="inline-flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white hover:bg-red-400"
            >
              <BellRing className="h-4 w-4" />
              Acknowledge RED Alert
            </button>
          )}
      </div>

      {/* Primary Incident Overview */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <TriageBadge level={incident.triageLevel} score={incident.triageScore} />
            <StatusBadge status={incident.status} />
            {incident.triageOverridden && (
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                Coordinator Override
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-4 w-4" />
            Reported {new Date(incident.createdAt).toLocaleString()} (Wait:{' '}
            {formatWaitDuration(incident.createdAt)})
          </span>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-white">
            {formatIncidentType(incident.type)}
          </h2>
          <p className="mt-2 text-sm text-slate-200 leading-relaxed">
            {incident.description}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
          <div>
            <p className="text-slate-400 uppercase font-semibold">Location</p>
            <p className="mt-1 flex items-start gap-1.5 text-slate-100 font-medium">
              <MapPin className="h-4 w-4 shrink-0 text-orange-400" />
              <span>
                {incident.location?.area} — {incident.location?.address}
              </span>
            </p>
          </div>
          <div>
            <p className="text-slate-400 uppercase font-semibold">People Affected</p>
            <p className="mt-1 flex items-center gap-1.5 text-slate-100 font-medium">
              <Users className="h-4 w-4 text-orange-400" />
              {incident.peopleAffected} person(s)
            </p>
          </div>
          <div>
            <p className="text-slate-400 uppercase font-semibold">Hazard Profile</p>
            <p className="mt-1 text-slate-100 font-medium">
              Severity: {incident.severity} •{' '}
              {incident.canSpread ? 'Can spread' : 'Contained'}
            </p>
          </div>
          <div>
            <p className="text-slate-400 uppercase font-semibold">Vulnerable People</p>
            <p className="mt-1 flex items-center gap-1.5 text-slate-100 font-medium">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              {incident.hasVulnerablePeople
                ? incident.vulnerableGroups?.length
                  ? incident.vulnerableGroups.join(', ')
                  : 'Yes'
                : 'None reported'}
            </p>
          </div>
        </div>

        {/* Team Matcher Recommendation */}
        {teamRec && (
          <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
              Recommended Team Types ({teamRec.recommendedUnitCount}+ units suggested)
            </p>
            <p className="mt-1 text-xs text-slate-200">{teamRec.rationale}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {teamRec.suggestedTeamTypes.map((type) => (
                <span
                  key={type}
                  className="rounded-lg border border-orange-400/50 bg-slate-950/70 px-2.5 py-1 text-xs font-semibold text-orange-200"
                >
                  {type}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Assigned Teams + Status Progression */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Truck className="h-5 w-5 text-orange-400" />
            Assigned Response Teams
          </h3>

          {incident.assignedTeams?.length > 0 ? (
            <div className="space-y-2">
              {incident.assignedTeams.map((team) => (
                <div
                  key={team._id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{team.name}</p>
                    <p className="text-xs text-slate-400">
                      {team.type} • {team.stationArea}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      team.status === 'busy'
                        ? 'bg-orange-500/20 text-orange-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {team.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              No response teams dispatched yet.
            </p>
          )}

          {(isCoordinator || isResponder) && incident.status !== 'Resolved' && (
            <div className="border-t border-slate-800 pt-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Update Incident Progress
              </p>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional field note (e.g. Arrived on scene, fire contained)..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                {INCIDENT_STATUSES.filter((s) => s !== incident.status).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleStatusUpdate(st)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                      st === 'Resolved'
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'border border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                    }`}
                  >
                    {st === 'Resolved' && <CheckCircle2 className="h-4 w-4" />}
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Coordinator Controls: Triage Override & Team Dispatch */}
        {isCoordinator ? (
          <div className="space-y-6">
            <form
              onSubmit={handleOverrideTriage}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-3"
            >
              <h3 className="text-lg font-bold text-white">
                Coordinator Triage Override
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={overrideLevel}
                  onChange={(e) => setOverrideLevel(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="red">RED — Critical</option>
                  <option value="orange">ORANGE — Serious</option>
                  <option value="yellow">YELLOW — Urgent</option>
                  <option value="green">GREEN — Stable</option>
                </select>
                <input
                  type="text"
                  value={overrideNote}
                  onChange={(e) => setOverrideNote(e.target.value)}
                  placeholder="Reason for override (optional)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction}
                className="rounded-xl border border-orange-500/50 bg-orange-500/15 px-4 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500/25"
              >
                Save Triage Level
              </button>
            </form>

            {incident.status !== 'Resolved' && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">
                    Dispatch Available Teams
                  </h3>
                  <button
                    type="button"
                    disabled={busyAction || selectedTeamIds.length === 0}
                    onClick={handleAssignTeams}
                    className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-orange-400 disabled:opacity-50"
                  >
                    Dispatch Selected ({selectedTeamIds.length})
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {sortedTeams.map((team) => {
                    const isBusy = team.status === 'busy';
                    const alreadyHere = assignedIds.has(team._id);
                    const disabled = isBusy || alreadyHere;
                    const recommended = suggestedSet.has(team.type);
                    const checked = selectedTeamIds.includes(team._id);

                    return (
                      <label
                        key={team._id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                          disabled
                            ? 'border-slate-800 bg-slate-950/40 opacity-55 cursor-not-allowed'
                            : checked
                              ? 'border-orange-500 bg-orange-500/15 cursor-pointer'
                              : 'border-slate-800 bg-slate-950/80 hover:border-slate-600 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={checked}
                            onChange={() => toggleTeamSelect(team._id)}
                            className="h-4 w-4 accent-orange-500"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-white">
                              {team.name}{' '}
                              {recommended && (
                                <span className="ml-1 text-[10px] uppercase text-orange-400">
                                  ★ Suggested
                                </span>
                              )}
                            </p>
                            <p className="truncate text-slate-400">
                              {team.type} • {team.stationArea}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                            alreadyHere
                              ? 'bg-sky-500/20 text-sky-300'
                              : isBusy
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {alreadyHere ? 'Assigned' : team.status}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Status History placed alongside Assigned Teams for non-coordinators */
          <StatusTimeline history={incident.statusHistory} />
        )}
      </div>

      {isCoordinator && <StatusTimeline history={incident.statusHistory} />}
    </div>
  );
}

/**
 * Timestamped status and audit history timeline component.
 *
 * @param {{ history: Array<object> }} props - Status history array.
 * @returns {JSX.Element} Timeline panel.
 */
function StatusTimeline({ history = [] }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <h3 className="text-lg font-bold text-white mb-4">
        Timestamped Incident Timeline
      </h3>
      <ol className="space-y-4 border-l-2 border-slate-800 pl-4">
        {[...history].reverse().map((entry, idx) => (
          <li key={idx} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-orange-500" />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={entry.status} />
              <span className="font-semibold text-slate-200">
                {entry.changedByName || 'System'}
              </span>
              <span className="text-slate-500">
                {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
            {entry.note && (
              <p className="mt-1 text-sm text-slate-300">{entry.note}</p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
