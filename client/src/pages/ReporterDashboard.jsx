/**
 * @file client/src/pages/ReporterDashboard.jsx
 * @description Citizen/field reporter dashboard displaying only the logged-in
 * user's submitted incidents and their live dispatch/triage progress.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, RefreshCw } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import SummaryCards from '../components/SummaryCards';
import IncidentCard from '../components/IncidentCard';

/**
 * Render the Reporter Dashboard showing own incidents.
 *
 * @returns {JSX.Element} Reporter dashboard page.
 */
export default function ReporterDashboard() {
  const [incidents, setIncidents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMyIncidents = useCallback(async () => {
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
    fetchMyIncidents();
  }, [fetchMyIncidents]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">My Reported Incidents</h2>
          <p className="mt-1 text-sm text-slate-400">
            Track triage status and live unit dispatch for incidents you submitted.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchMyIncidents}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-orange-400"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report Emergency
          </Link>
        </div>
      </div>

      <SummaryCards summary={summary} showTeams={false} />

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <p className="text-base font-semibold text-slate-200">
            You have not reported any incidents yet.
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Use the Report Emergency form to alert NYC Emergency Command.
          </p>
          <Link
            to="/report"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-orange-400"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report an Incident
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {incidents.map((inc) => (
            <IncidentCard key={inc._id} incident={inc} />
          ))}
        </div>
      )}
    </div>
  );
}
