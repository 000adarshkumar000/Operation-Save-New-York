/**
 * @file client/src/pages/CoordinatorBoardPage.jsx
 * @description Coordinator Priority Board displaying summary KPIs, flashing RED
 * alert notifications with audible alarm & re-alert monitoring, search and
 * multi-attribute filters, and triage-sorted incident cards.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  Filter,
  RefreshCw,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import { useRedAlertMonitor } from '../hooks/useRedAlertMonitor';
import SummaryCards from '../components/SummaryCards';
import IncidentCard from '../components/IncidentCard';
import {
  INCIDENT_STATUSES,
  INCIDENT_TYPES,
  NYC_BOROUGHS,
} from '../utils/constants';

/**
 * Render the Coordinator Priority Command Board.
 *
 * @returns {JSX.Element} Priority board page.
 */
export default function CoordinatorBoardPage() {
  const { addToast } = useToast();
  const { socket } = useSocket();

  const [incidents, setIncidents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [soundMuted, setSoundMuted] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    type: '',
    area: '',
    status: '',
    triageLevel: '',
  });

  const fetchBoard = useCallback(async () => {
    setError('');
    try {
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.type) params.type = filters.type;
      if (filters.area) params.area = filters.area;
      if (filters.status) params.status = filters.status;
      if (filters.triageLevel) params.triageLevel = filters.triageLevel;

      const res = await api.get('/incidents', { params });
      setIncidents(res.data.incidents || []);
      setSummary(res.data.summary || null);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBoard();
    const poll = setInterval(fetchBoard, 15000);
    return () => clearInterval(poll);
  }, [fetchBoard]);

  useEffect(() => {
    if (!socket) return;
    const handleRealtime = () => fetchBoard();
    socket.on('incident:created', handleRealtime);
    socket.on('incident:updated', handleRealtime);
    return () => {
      socket.off('incident:created', handleRealtime);
      socket.off('incident:updated', handleRealtime);
    };
  }, [socket, fetchBoard]);

  const { unacknowledgedRedIncidents, triggerTestSound } = useRedAlertMonitor(
    incidents,
    { enabled: true, soundMuted, realertSeconds: 45 }
  );

  const handleAcknowledge = async (incidentId) => {
    try {
      await api.patch(`/incidents/${incidentId}/acknowledge`);
      addToast('RED emergency alert acknowledged.', 'success');
      fetchBoard();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const resetFilters = () => {
    setFilters({ search: '', type: '', area: '', status: '', triageLevel: '' });
  };

  return (
    <div className="space-y-6">
      {/* Header & Sound Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Coordinator Priority Board
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Sorted automatically by triage severity (RED → GREEN) and longest waiting time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const nextMuted = !soundMuted;
              setSoundMuted(nextMuted);
              if (!nextMuted) triggerTestSound();
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              soundMuted
                ? 'border-slate-700 bg-slate-900 text-slate-400'
                : 'border-orange-500/50 bg-orange-500/15 text-orange-300'
            }`}
          >
            {soundMuted ? (
              <>
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                Alerts Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Alarm Audio On
              </>
            )}
          </button>

          <button
            type="button"
            onClick={fetchBoard}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {/* Flashing Banner for Unacknowledged RED Incidents */}
      {unacknowledgedRedIncidents.length > 0 && (
        <div
          role="alert"
          className="animate-red-alert flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500 bg-red-950/60 p-4 text-red-100"
        >
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-red-200">
                Critical RED Alert — {unacknowledgedRedIncidents.length}{' '}
                Unacknowledged Emergency
                {unacknowledgedRedIncidents.length > 1 ? 's' : ''}
              </p>
              <p className="mt-0.5 text-xs text-red-200/90">
                Alarm re-triggers automatically every 45s until acknowledged or dispatched.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleAcknowledge(unacknowledgedRedIncidents[0]._id)}
            className="rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white hover:bg-red-400"
          >
            Acknowledge Latest RED
          </button>
        </div>
      )}

      <SummaryCards summary={summary} showTeams />

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search address, borough, description..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by triage level"
            value={filters.triageLevel}
            onChange={(e) => setFilters({ ...filters, triageLevel: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          >
            <option value="">All Levels</option>
            <option value="red">RED — Critical</option>
            <option value="orange">ORANGE — Serious</option>
            <option value="yellow">YELLOW — Urgent</option>
            <option value="green">GREEN — Stable</option>
          </select>

          <select
            aria-label="Filter by incident type"
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          >
            <option value="">All Types</option>
            {INCIDENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by borough"
            value={filters.area}
            onChange={(e) => setFilters({ ...filters, area: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          >
            <option value="">All Boroughs</option>
            {NYC_BOROUGHS.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {INCIDENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {(filters.search ||
          filters.type ||
          filters.area ||
          filters.status ||
          filters.triageLevel) && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-orange-400" />
              Showing {incidents.length} matching incidents
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-orange-400 hover:text-orange-300"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <p className="text-base font-semibold text-slate-200">
            No incidents match your current filters.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {incidents.map((inc) => (
            <IncidentCard
              key={inc._id}
              incident={inc}
              isCoordinator
              onAcknowledge={handleAcknowledge}
            />
          ))}
        </div>
      )}
    </div>
  );
}
