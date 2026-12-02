/**
 * @file client/src/pages/ReportIncidentPage.jsx
 * @description Validated emergency incident submission form with NYC borough
 * presets, vulnerable-person flags, spread indicator, and instant triage result.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Send } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  INCIDENT_TYPES,
  NYC_BOROUGHS,
  SEVERITY_OPTIONS,
  VULNERABLE_GROUP_OPTIONS,
} from '../utils/constants';
import { getDefaultRouteForRole } from '../components/ProtectedRoute';

/**
 * Render the validated incident reporting form.
 *
 * @returns {JSX.Element} Incident submission page.
 */
export default function ReportIncidentPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    type: 'medical',
    description: '',
    address: '',
    area: 'Manhattan',
    lat: '40.7580',
    lng: '-73.9855',
    peopleAffected: 1,
    hasVulnerablePeople: false,
    vulnerableGroups: [],
    canSpread: false,
    severity: 'moderate',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [duplicateCandidates, setDuplicateCandidates] = useState([]);
  const [confirmDuplicateBypass, setConfirmDuplicateBypass] = useState(false);

  const handleBoroughChange = (areaName) => {
    const preset = NYC_BOROUGHS.find((b) => b.name === areaName);
    setForm((prev) => ({
      ...prev,
      area: areaName,
      lat: preset ? String(preset.lat) : prev.lat,
      lng: preset ? String(preset.lng) : prev.lng,
    }));
  };

  const toggleVulnerableGroup = (group) => {
    setForm((prev) => {
      const exists = prev.vulnerableGroups.includes(group);
      const nextGroups = exists
        ? prev.vulnerableGroups.filter((g) => g !== group)
        : [...prev.vulnerableGroups, group];
      return {
        ...prev,
        vulnerableGroups: nextGroups,
        hasVulnerablePeople: nextGroups.length > 0 ? true : prev.hasVulnerablePeople,
      };
    });
  };

  const applyDemoPreset = (presetType) => {
    if (presetType === 'pregnancy') {
      setForm({
        type: 'medical',
        description:
          'Pregnant woman in stable condition requesting ambulance transport to nearby hospital.',
        address: '425 W 59th St, Midtown West, New York, NY',
        area: 'Manhattan',
        lat: '40.7699',
        lng: '-73.9866',
        peopleAffected: 1,
        hasVulnerablePeople: true,
        vulnerableGroups: ['pregnant'],
        canSpread: false,
        severity: 'low',
      });
    } else {
      setForm({
        type: 'fire',
        description:
          'Multi-floor residential building fire with heavy smoke and many residents trapped inside.',
        address: '142 Delancey St, Lower East Side, New York, NY',
        area: 'Manhattan',
        lat: '40.7186',
        lng: '-73.9879',
        peopleAffected: 18,
        hasVulnerablePeople: true,
        vulnerableGroups: ['trapped', 'elderly'],
        canSpread: true,
        severity: 'critical',
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.description.trim().length < 5) {
      setError('Please enter at least 5 characters describing the emergency.');
      return;
    }
    if (!form.address.trim()) {
      setError('Please enter a street address or landmark.');
      return;
    }

    setSubmitting(true);
    try {
      const locationPayload = {
        address: form.address.trim(),
        area: form.area,
        lat: form.lat ? Number(form.lat) : null,
        lng: form.lng ? Number(form.lng) : null,
      };

      // Pre-flight duplicate check unless the reporter explicitly confirmed submitting anyway.
      if (!confirmDuplicateBypass) {
        const dupRes = await api.post('/incidents/check-duplicate', {
          type: form.type,
          location: locationPayload,
        });
        if (dupRes.data.hasPotentialDuplicate) {
          setDuplicateCandidates(dupRes.data.candidates || []);
          setSubmitting(false);
          return;
        }
      }

      const res = await api.post('/incidents', {
        type: form.type,
        description: form.description.trim(),
        location: locationPayload,
        peopleAffected: Number(form.peopleAffected),
        hasVulnerablePeople: form.hasVulnerablePeople,
        vulnerableGroups: form.vulnerableGroups,
        canSpread: form.canSpread,
        severity: form.severity,
      });

      const created = res.data.incident;
      addToast(
        `Incident reported! Triaged as ${created.triageLevel.toUpperCase()} (${created.suggestedTeamTypes.join(', ')})`,
        created.triageLevel === 'red' ? 'error' : 'success',
        6000
      );

      navigate(`/incidents/${created._id}`, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Report Emergency Incident</h2>
          <p className="mt-1 text-sm text-slate-400">
            Provide clear details so the triage engine can assign the right priority and NYC response teams.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyDemoPreset('pregnancy')}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            Fill Demo: Pregnancy (GREEN)
          </button>
          <button
            type="button"
            onClick={() => applyDemoPreset('fire')}
            className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
          >
            Fill Demo: Building Fire (RED)
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl"
      >
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {duplicateCandidates.length > 0 && (
          <div className="rounded-xl border border-amber-500/60 bg-amber-500/10 p-4 text-sm text-amber-100 space-y-3">
            <div className="font-bold text-amber-300">
              Potential Duplicate Report Detected Nearby
            </div>
            <p className="text-xs text-amber-100/90">
              An active incident of the same type was recently reported near this location:
            </p>
            <ul className="space-y-1.5 text-xs">
              {duplicateCandidates.map((dup) => (
                <li
                  key={dup._id}
                  className="rounded-lg border border-amber-500/30 bg-slate-950/70 p-2.5"
                >
                  <p className="font-semibold text-white">
                    {dup.location?.area} — {dup.location?.address} ({dup.triageLevel.toUpperCase()})
                  </p>
                  <p className="text-slate-300 mt-0.5">{dup.reason}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                onClick={() => setConfirmDuplicateBypass(true)}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Submit as Separate Incident Anyway
              </button>
              <button
                type="button"
                onClick={() => {
                  setDuplicateCandidates([]);
                  setConfirmDuplicateBypass(false);
                }}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Incident Type
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              {INCIDENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Severity Assessment
            </label>
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              {SEVERITY_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Situation Description
          </label>
          <textarea
            required
            minLength={5}
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe hazards, injuries, access points, or trapped individuals..."
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              NYC Borough / Area
            </label>
            <select
              value={form.area}
              onChange={(e) => handleBoroughChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            >
              {NYC_BOROUGHS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Street Address / Landmark
            </label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="e.g., 350 5th Ave, Midtown"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              People Affected
            </label>
            <input
              type="number"
              min={1}
              max={100000}
              required
              value={form.peopleAffected}
              onChange={(e) =>
                setForm({ ...form, peopleAffected: Math.max(1, Number(e.target.value)) })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Latitude (Optional)
            </label>
            <input
              type="number"
              step="any"
              value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Longitude (Optional)
            </label>
            <input
              type="number"
              step="any"
              value={form.lng}
              onChange={(e) => setForm({ ...form, lng: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.canSpread}
                onChange={(e) => setForm({ ...form, canSpread: e.target.checked })}
                className="h-4 w-4 rounded border-slate-600 accent-orange-500"
              />
              <span>Hazard can spread (fire, gas, collapse, flood)</span>
            </label>

            <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hasVulnerablePeople}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hasVulnerablePeople: e.target.checked,
                    vulnerableGroups: e.target.checked ? form.vulnerableGroups : [],
                  })
                }
                className="h-4 w-4 rounded border-slate-600 accent-orange-500"
              />
              <span>Vulnerable people involved</span>
            </label>
          </div>

          <div className="pt-1">
            <p className="text-xs font-medium text-slate-400 mb-2">
              Specific vulnerable groups (select any that apply):
            </p>
            <div className="flex flex-wrap gap-2">
              {VULNERABLE_GROUP_OPTIONS.map((opt) => {
                const selected = form.vulnerableGroups.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleVulnerableGroup(opt.value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-orange-500 bg-orange-500/20 text-orange-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(getDefaultRouteForRole(user?.role))}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-orange-400 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Submitting...' : 'Submit Emergency Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
