/**
 * @file client/src/pages/ResponderDashboardPage.jsx
 * @description Responder field dashboard showing ONLY incidents assigned to the
 * logged-in responder's team with quick status progression controls.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PlayCircle, RefreshCw } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import SummaryCards from '../components/SummaryCards';
import TriageBadge from '../components/TriageBadge';
import StatusBadge from '../components/StatusBadge';
import { formatIncidentType, formatWaitDuration } from '../utils/constants';

/**
 * Render the Responder Assignments dashboard.
 *
 * @returns {JSX.Element} Responder dashboard page.
 */
export default function ResponderDashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { socket } = useSocket();

  const [incidents, setIncidents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const fetchAssignments = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/incidents');
      setIncidents(res.data.incidents || []);
      setSummary(res.data.summary || null);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssignments();
    const poll = setInterval(fetchAssignments, 15000);
    return () => clearInterval(poll);
  }, [fetchAssignments]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => fetchAssignments();
    socket.on('incident:updated', handleUpdate);
    return () => socket.off('incident:updated', handleUpdate);
  }, [socket, fetchAssignments]);

  const handleQuickStatus = async (incidentId, status) => {
    setUpdatingId(incidentId);
    try {
      await api.patch(`/incidents/${incidentId}/status`, { status });
      addToast(
        status === 'Resolved'
          ? 'Incident resolved! Your team is now marked FREE.'
          : `Status updated to ${status}.`,
        'success'
      );
      await fetchAssignments();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Team Assignments</h2>
          <p className="mt-1 text-sm text-slate-400">
            Active dispatches for{' '}
            <strong className="text-orange-400">
              {user?.teamId?.name || 'your response unit'}
            </strong>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAssignments}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <SummaryCards summary={summary} showTeams={false} />

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <p className="text-base font-semibold text-slate-200">
            No incidents are currently assigned to your team.
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Stand by for dispatch orders from NYC Emergency Command.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => (
            <div
              key={inc._id}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <TriageBadge level={inc.triageLevel} score={inc.triageScore} />
                  <StatusBadge status={inc.status} />
                </div>
                <span className="text-xs text-slate-400">
                  {inc.status === 'Resolved'
                    ? 'Resolved'
                    : `Elapsed ${formatWaitDuration(inc.createdAt)}`}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-white">
                  {formatIncidentType(inc.type)}
                </h3>
                <p className="mt-1 text-sm text-slate-300">{inc.description}</p>
                <p className="mt-2 text-xs text-slate-400">
                  <strong className="text-slate-200">{inc.location?.area}</strong> —{' '}
                  {inc.location?.address} ({inc.peopleAffected} affected)
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                <Link
                  to={`/incidents/${inc._id}`}
                  className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Open Full Incident Log →
                </Link>

                {inc.status !== 'Resolved' && (
                  <div className="flex flex-wrap gap-2">
                    {inc.status !== 'In Progress' && (
                      <button
                        type="button"
                        disabled={updatingId === inc._id}
                        onClick={() => handleQuickStatus(inc._id, 'In Progress')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/50 bg-orange-500/15 px-3.5 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Mark In Progress
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={updatingId === inc._id}
                      onClick={() => handleQuickStatus(inc._id, 'Resolved')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
