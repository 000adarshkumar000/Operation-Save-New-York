/**
 * @file client/src/pages/MapViewPage.jsx
 * @description Interactive React Leaflet + OpenStreetMap view plotting active
 * and resolved NYC incidents with colour-coded triage markers and clickable
 * dispatch popups.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { RefreshCw } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useSocket } from '../context/SocketContext';
import TriageBadge from '../components/TriageBadge';
import StatusBadge from '../components/StatusBadge';
import { formatIncidentType, NYC_BOROUGHS } from '../utils/constants';

const TRIAGE_COLORS = {
  red: '#ef4444',
  orange: '#f97316',
  yellow: '#facc15',
  green: '#10b981',
};

/**
 * Resolve map coordinates for an incident, falling back to its NYC borough
 * centroid when exact GPS coordinates were omitted at report time.
 *
 * @param {object} inc - Incident object.
 * @returns {[number, number]} [lat, lng] pair.
 */
function resolveCoordinates(inc) {
  if (
    typeof inc.location?.lat === 'number' &&
    typeof inc.location?.lng === 'number'
  ) {
    return [inc.location.lat, inc.location.lng];
  }
  const borough = NYC_BOROUGHS.find(
    (b) => b.name.toLowerCase() === (inc.location?.area || '').toLowerCase()
  );
  return borough ? [borough.lat, borough.lng] : [40.73061, -73.935242];
}

/**
 * Render the interactive NYC emergency map view.
 *
 * @returns {JSX.Element} Map page.
 */
export default function MapViewPage() {
  const { socket } = useSocket();
  const [incidents, setIncidents] = useState([]);
  const [levelFilter, setLevelFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncidents = useCallback(async () => {
    setError('');
    try {
      const params = levelFilter ? { triageLevel: levelFilter } : {};
      const res = await api.get('/incidents', { params });
      setIncidents(res.data.incidents || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [levelFilter]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadIncidents();
    socket.on('incident:created', refresh);
    socket.on('incident:updated', refresh);
    return () => {
      socket.off('incident:created', refresh);
      socket.off('incident:updated', refresh);
    };
  }, [socket, loadIncidents]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">NYC Live Incident Map</h2>
          <p className="mt-1 text-sm text-slate-400">
            Colour-coded OpenStreetMap situational view across all five boroughs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter map by triage level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white focus:border-orange-500 focus:outline-none"
          >
            <option value="">All Triage Levels</option>
            <option value="red">RED — Critical</option>
            <option value="orange">ORANGE — Serious</option>
            <option value="yellow">YELLOW — Urgent</option>
            <option value="green">GREEN — Stable</option>
          </select>

          <button
            type="button"
            onClick={loadIncidents}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Accessible Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
        <span className="font-semibold text-slate-300">Triage Legend:</span>
        {(['red', 'orange', 'yellow', 'green'] ).map((lvl) => (
          <TriageBadge key={lvl} level={lvl} compact />
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl">
        {loading ? (
          <div className="h-[520px] animate-pulse bg-slate-900" />
        ) : (
          <MapContainer
            center={[40.73061, -73.935242]}
            zoom={12}
            style={{ height: '540px', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {incidents.map((inc) => {
              const pos = resolveCoordinates(inc);
              const color = TRIAGE_COLORS[inc.triageLevel] || '#facc15';
              return (
                <CircleMarker
                  key={inc._id}
                  center={pos}
                  radius={inc.triageLevel === 'red' ? 13 : 9}
                  pathOptions={{
                    color,
                    fillColor: color,
                    fillOpacity: inc.status === 'Resolved' ? 0.35 : 0.8,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div className="min-w-[210px] space-y-2 text-slate-900">
                      <div className="font-bold text-sm">
                        {formatIncidentType(inc.type)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                          {inc.triageLevel}
                        </span>
                        <StatusBadge status={inc.status} />
                      </div>
                      <p className="text-xs text-slate-700">{inc.description}</p>
                      <p className="text-xs font-medium text-slate-800">
                        {inc.location?.area} — {inc.location?.address}
                      </p>
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="inline-block rounded bg-orange-500 px-3 py-1 text-xs font-bold text-slate-950"
                      >
                        Open Incident →
                      </Link>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        )}
      </div>
    </div>
  );
}
