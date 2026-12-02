/**
 * @file client/src/pages/TeamsPanelPage.jsx
 * @description Response teams availability directory showing free vs busy units,
 * station boroughs, specialties, and links to active incidents.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';

/**
 * Render the Response Teams availability panel.
 *
 * @returns {JSX.Element} Teams panel page.
 */
export default function TeamsPanelPage() {
  const [teams, setTeams] = useState([]);
  const [summary, setSummary] = useState({ total: 0, free: 0, busy: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTeams = useCallback(async () => {
    setError('');
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const res = await api.get('/teams', { params });
      setTeams(res.data.teams || []);
      setSummary(res.data.summary || { total: 0, free: 0, busy: 0 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">NYC Response Teams</h2>
          <p className="mt-1 text-sm text-slate-400">
            Live availability across all 8 emergency response specialties. Busy teams cannot be double-booked.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchTeams}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase text-slate-400 font-semibold">Total Units</p>
          <p className="mt-1 text-2xl font-bold text-white">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <p className="text-xs uppercase text-emerald-300 font-semibold">Free & Ready</p>
          <p className="mt-1 text-2xl font-bold text-emerald-200">{summary.free}</p>
        </div>
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4">
          <p className="text-xs uppercase text-orange-300 font-semibold">Dispatched / Busy</p>
          <p className="mt-1 text-2xl font-bold text-orange-200">{summary.busy}</p>
        </div>
      </div>

      <div className="flex gap-2">
        {[
          { value: '', label: 'All Units' },
          { value: 'free', label: 'Free Only' },
          { value: 'busy', label: 'Busy Only' },
        ].map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.value
                ? 'bg-orange-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => {
            const isFree = team.status === 'free';
            return (
              <div
                key={team._id}
                className={`rounded-xl border p-5 bg-slate-900 ${
                  isFree ? 'border-slate-800' : 'border-orange-500/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {isFree ? (
                      <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
                    ) : (
                      <Truck className="h-5 w-5 text-orange-400 shrink-0" />
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-white">{team.name}</h3>
                      <p className="text-xs text-slate-400">{team.type}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      isFree
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-orange-500/20 text-orange-300'
                    }`}
                  >
                    {team.status}
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-400">
                  Station Borough: <span className="text-slate-200">{team.stationArea}</span>
                </p>

                {team.currentIncidentId && (
                  <div className="mt-3 border-t border-slate-800 pt-2.5 text-xs">
                    <p className="text-slate-400">
                      Active Call:{' '}
                      <span className="text-slate-200">
                        {team.currentIncidentId.location?.area} —{' '}
                        {team.currentIncidentId.location?.address}
                      </span>
                    </p>
                    <Link
                      to={`/incidents/${team.currentIncidentId._id}`}
                      className="mt-1 inline-block font-semibold text-orange-400 hover:text-orange-300"
                    >
                      Inspect Incident →
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
