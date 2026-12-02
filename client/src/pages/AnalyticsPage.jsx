/**
 * @file client/src/pages/AnalyticsPage.jsx
 * @description Coordinator analytics dashboard powered by Chart.js displaying
 * triage distributions, incident types, response times, borough hotspots,
 * hourly trends, and historical predictive hotspot risk rankings.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { BarChart3, Clock, Flame, RefreshCw } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { formatIncidentType } from '../utils/constants';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

const CHART_TEXT_COLOR = '#cbd5e1';
const GRID_COLOR = 'rgba(148, 163, 184, 0.12)';

/**
 * Render the Coordinator Analytics & Predictive Hotspots dashboard.
 *
 * @returns {JSX.Element} Analytics page.
 */
export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/analytics');
      setData(res.data.analytics);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900"
          />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
        {error || 'Analytics unavailable.'}
      </div>
    );
  }

  const triageChartData = {
    labels: ['RED', 'ORANGE', 'YELLOW', 'GREEN'],
    datasets: [
      {
        data: [
          data.byTriageLevel.red || 0,
          data.byTriageLevel.orange || 0,
          data.byTriageLevel.yellow || 0,
          data.byTriageLevel.green || 0,
        ],
        backgroundColor: ['#ef4444', '#f97316', '#facc15', '#10b981'],
        borderColor: '#0f172a',
        borderWidth: 2,
      },
    ],
  };

  const typeEntries = Object.entries(data.byType || {});
  const typeChartData = {
    labels: typeEntries.map(([k]) => formatIncidentType(k)),
    datasets: [
      {
        label: 'Incidents',
        data: typeEntries.map(([, v]) => v),
        backgroundColor: '#f97316',
        borderRadius: 6,
      },
    ],
  };

  const hotspotChartData = {
    labels: (data.hotspots || []).map((h) => h.area),
    datasets: [
      {
        label: 'Total Incidents',
        data: (data.hotspots || []).map((h) => h.total),
        backgroundColor: '#38bdf8',
        borderRadius: 6,
      },
      {
        label: 'Currently Active',
        data: (data.hotspots || []).map((h) => h.active),
        backgroundColor: '#ef4444',
        borderRadius: 6,
      },
    ],
  };

  const trendChartData = {
    labels: (data.hourlyTrend || []).map((b) => b.label),
    datasets: [
      {
        label: 'Incidents Reported',
        data: (data.hourlyTrend || []).map((b) => b.count),
        borderColor: '#f97316',
        backgroundColor: 'rgba(249, 115, 22, 0.2)',
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: CHART_TEXT_COLOR } },
    },
    scales: {
      x: { ticks: { color: CHART_TEXT_COLOR }, grid: { color: GRID_COLOR } },
      y: {
        beginAtZero: true,
        ticks: { color: CHART_TEXT_COLOR, precision: 0 },
        grid: { color: GRID_COLOR },
      },
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Operations Analytics & Hotspots
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Response benchmarks, borough demand trends, and historical risk forecasting.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAnalytics}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {/* Response Time & Volume KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase font-semibold text-slate-400">
            Total Incidents Logged
          </p>
          <p className="mt-1 text-2xl font-bold text-white">
            {data.totals.incidents}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase font-semibold text-slate-400">
            Avg Dispatch Time
          </p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-orange-400">
            <Clock className="h-5 w-5" />
            {data.responseTimes.avgDispatchMinutes} min
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase font-semibold text-slate-400">
            Avg Resolution Time
          </p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-emerald-400">
            <Clock className="h-5 w-5" />
            {data.responseTimes.avgResolutionMinutes} min
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs uppercase font-semibold text-slate-400">
            Free / Total Teams
          </p>
          <p className="mt-1 text-2xl font-bold text-sky-400">
            {data.totals.freeTeams} / {data.totals.totalTeams}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-orange-400" />
            Incidents by Triage Level
          </h3>
          <div className="h-64">
            <Doughnut
              data={triageChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { labels: { color: CHART_TEXT_COLOR } } },
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4">
            Hourly Intake Trend (Last 6 Hours)
          </h3>
          <div className="h-64">
            <Line data={trendChartData} options={commonOptions} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4">
            Incidents by Category
          </h3>
          <div className="h-64">
            <Bar data={typeChartData} options={commonOptions} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4">
            NYC Borough Hotspots
          </h3>
          <div className="h-64">
            <Bar data={hotspotChartData} options={commonOptions} />
          </div>
        </div>
      </div>

      {/* Predictive Hotspot Risk View */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Flame className="h-5 w-5 text-orange-400" />
          <h3 className="text-lg font-bold text-white">
            Predictive Hotspot Risk Forecast
          </h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Weighted by historical incident density, severity tier, and recency decay to guide pre-positioning of NYC emergency units.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <th className="py-2.5 pr-4">Borough / Area</th>
                <th className="py-2.5 pr-4">Predicted Risk</th>
                <th className="py-2.5 pr-4">Risk Score</th>
                <th className="py-2.5 pr-4">Dominant Hazard</th>
                <th className="py-2.5">Historical Calls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data.predictiveHotspots || []).map((row) => (
                <tr key={row.area} className="text-slate-200">
                  <td className="py-3 pr-4 font-semibold text-white">{row.area}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        row.predictedLevel === 'High'
                          ? 'bg-red-500/20 text-red-300'
                          : row.predictedLevel === 'Moderate'
                            ? 'bg-orange-500/20 text-orange-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {row.predictedLevel}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-orange-300">
                    {row.riskScore}
                  </td>
                  <td className="py-3 pr-4">
                    {formatIncidentType(row.dominantType)}
                  </td>
                  <td className="py-3">{row.historicalCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
