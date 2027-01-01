import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Tractor,
  Navigation,
  Radio,
  StopCircle,
  Plus,
  Trash2,
  Phone,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import FarmMap from '../components/FarmMap.jsx';
import { api } from '../services/api.js';
import { formatCoord, googleMapsNavUrl } from '../utils/geo.js';

const STATUS_STYLE = {
  Available: 'bg-slate-100 text-slate-700',
  Assigned: 'bg-blue-100 text-blue-800',
  'En Route': 'bg-amber-100 text-amber-800',
  Working: 'bg-farm-100 text-farm-800',
  Maintenance: 'bg-red-100 text-red-800',
};

export default function TractorsPage() {
  const [tractors, setTractors] = useState([]);
  const [fields, setFields] = useState([]);
  const [form, setForm] = useState({
    tractorNumber: '',
    brandModel: '',
    horsepower: 45,
    operatorName: '',
    operatorPhone: '',
    assignedFieldId: '',
    taskDescription: '',
  });
  const [trackingId, setTrackingId] = useState(null);
  const watchRef = useRef(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [focusCoord, setFocusCoord] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [tRes, fRes] = await Promise.all([api.getTractors({}), api.getFields({ scope: 'all' })]);
      setTractors(tRes.tractors || []);
      setFields(fRes.fields || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadAll();
    return () => {
      if (watchRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
    };
  }, [loadAll]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await api.createTractor(form);
      setMsg(res.message);
      setForm({
        tractorNumber: '',
        brandModel: '',
        horsepower: 45,
        operatorName: '',
        operatorPhone: '',
        assignedFieldId: '',
        taskDescription: '',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssign = async (tractorId, fieldId) => {
    setError('');
    setMsg('');
    try {
      const res = await api.assignTractor(tractorId, { fieldId });
      setMsg(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const startLiveTracking = (tractor) => {
    setError('');
    setMsg('');
    if (!('geolocation' in navigator)) {
      setError('Device GPS is not supported on this browser.');
      return;
    }
    if (watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }

    setTrackingId(tractor._id);
    setMsg(`Live GPS tracking started for ${tractor.tractorNumber}. Keep this page open while driving.`);

    watchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lng = Math.round(pos.coords.longitude * 1000000) / 1000000;
        const speedKmh = pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : 0;
        try {
          await api.updateTractorLocation(tractor._id, {
            trackingEnabled: true,
            latitude: lat,
            longitude: lng,
            speedKmh,
            accuracyMeters: Math.round(pos.coords.accuracy * 10) / 10,
          });
          setFocusCoord({ lat, lng, zoom: 16 });
          await loadAll();
        } catch (err) {
          setError(err.message);
        }
      },
      (err) => {
        setTrackingId(null);
        if (err.code === err.PERMISSION_DENIED) {
          setError('GPS permission denied. Enable location access to broadcast live tractor position.');
        } else {
          setError('Unable to track tractor GPS signal right now. Try moving outdoors.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  };

  const stopLiveTracking = async (tractor) => {
    if (watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setTrackingId(null);
    try {
      await api.updateTractorLocation(tractor._id, { trackingEnabled: false });
      setMsg(`Stopped GPS tracking for ${tractor.tractorNumber}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this tractor record?')) return;
    try {
      await api.deleteTractor(id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Tractor Management &amp; Live GPS Dispatch</h1>
        <p className="text-sm text-slate-500">
          Register tractors, assign operators to farmer fields, navigate directly to GPS destinations, and track live tractor positions.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> <span>{error}</span>
        </div>
      )}
      {msg && (
        <div className="flex items-center gap-2 rounded-2xl border border-farm-300 bg-farm-100 p-4 text-sm font-bold text-farm-900">
          <CheckCircle2 className="h-5 w-5 shrink-0" /> <span>{msg}</span>
        </div>
      )}

      {/* Live Fleet Map */}
      <div className="card-farm p-4">
        <FarmMap fields={fields} tractors={tractors} focusCoord={focusCoord} height="400px" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Register Tractor Form */}
        <form onSubmit={handleRegister} className="card-farm h-fit space-y-3 p-5 xl:col-span-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Plus className="h-5 w-5 text-farm-600" /> Register New Tractor
          </h2>
          <div>
            <label className="label-farm">Tractor Number *</label>
            <input
              className="input-farm uppercase"
              placeholder="e.g. KA-11-TR-4421"
              value={form.tractorNumber}
              onChange={(e) => setForm({ ...form, tractorNumber: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="label-farm">Brand / Model *</label>
              <input
                className="input-farm"
                placeholder="Mahindra 575 DI"
                value={form.brandModel}
                onChange={(e) => setForm({ ...form, brandModel: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">HP</label>
              <input
                type="number"
                className="input-farm"
                value={form.horsepower}
                onChange={(e) => setForm({ ...form, horsepower: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label-farm">Operator Name *</label>
            <input
              className="input-farm"
              placeholder="e.g. Mahesh Kumar"
              value={form.operatorName}
              onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Operator Phone *</label>
            <input
              type="tel"
              className="input-farm"
              placeholder="+91 98455 11022"
              value={form.operatorPhone}
              onChange={(e) => setForm({ ...form, operatorPhone: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Assign to Field (Optional)</label>
            <select
              className="input-farm"
              value={form.assignedFieldId}
              onChange={(e) => setForm({ ...form, assignedFieldId: e.target.value })}
            >
              <option value="">— Keep Unassigned —</option>
              {fields.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.fieldId} · {f.fieldName} ({f.village})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-farm">Work / Task Note</label>
            <input
              className="input-farm"
              placeholder="e.g. Rotavator ploughing"
              value={form.taskDescription}
              onChange={(e) => setForm({ ...form, taskDescription: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-farm w-full">
            <Tractor className="h-4 w-4" /> Register Tractor
          </button>
        </form>

        {/* Tractor Fleet List */}
        <div className="space-y-4 xl:col-span-8">
          {tractors.length === 0 ? (
            <div className="card-farm p-10 text-center text-sm text-slate-500">
              No tractors registered yet. Use the form on the left to add your first tractor.
            </div>
          ) : (
            tractors.map((t) => {
              const isLiveHere = trackingId === t._id;
              const dest = t.assignedField;
              const navUrl = dest?.latitude
                ? googleMapsNavUrl(
                    dest.latitude,
                    dest.longitude,
                    t.currentLocation?.latitude,
                    t.currentLocation?.longitude
                  )
                : null;

              return (
                <article key={t._id} className="card-farm p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-earth-100 text-2xl">
                        🚜
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-slate-900">{t.tractorNumber}</h3>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[t.status] || 'bg-slate-100'}`}>
                            {t.status}
                          </span>
                          {t.trackingEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-extrabold text-red-700">
                              <Radio className="h-3 w-3 animate-pulse" /> LIVE GPS
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-600">
                          {t.brandModel} · {t.horsepower} HP
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          Operator: {t.operatorName} ·
                          <a href={`tel:${t.operatorPhone}`} className="inline-flex items-center gap-1 text-farm-700 hover:underline">
                            <Phone className="h-3 w-3" /> {t.operatorPhone}
                          </a>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(t._id)}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      title="Delete tractor"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Assignment Selector */}
                  <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-farm-50/80 p-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600">Assigned Field Destination</label>
                      <select
                        className="input-farm py-2 text-xs"
                        value={dest?._id || ''}
                        onChange={(e) => handleAssign(t._id, e.target.value)}
                      >
                        <option value="">Unassigned (Available)</option>
                        {fields.map((f) => (
                          <option key={f._id} value={f._id}>
                            {f.fieldId} · {f.fieldName} ({f.village})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="text-xs">
                      <div className="font-bold text-slate-600">Target Field GPS &amp; Distance</div>
                      {dest?.latitude != null ? (
                        <div className="mt-1">
                          <div className="font-mono font-bold text-farm-800">
                            {formatCoord(dest.latitude, 5)}, {formatCoord(dest.longitude, 5)}
                          </div>
                          <div className="text-slate-600">
                            {t.distanceToFieldKm != null ? `${t.distanceToFieldKm} km away · ` : ''}
                            {dest.areaAcres} acres ({dest.cropType})
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1 text-slate-400">Select a field above to assign destination.</div>
                      )}
                    </div>
                  </div>

                  {/* Operator Actions */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {isLiveHere || t.trackingEnabled ? (
                      <button
                        type="button"
                        onClick={() => stopLiveTracking(t)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                      >
                        <StopCircle className="h-4 w-4" /> Stop Live Tracking
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startLiveTracking(t)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        <Radio className="h-4 w-4" /> Enable Live GPS Tracking
                      </button>
                    )}

                    {navUrl && (
                      <a
                        href={navUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-earth py-2 text-xs"
                      >
                        <Navigation className="h-4 w-4" /> Navigate to Assigned Field
                      </a>
                    )}

                    {t.currentLocation?.latitude != null && (
                      <button
                        type="button"
                        onClick={() =>
                          setFocusCoord({ lat: t.currentLocation.latitude, lng: t.currentLocation.longitude, zoom: 16 })
                        }
                        className="btn-outline-farm py-2 text-xs"
                      >
                        Locate Tractor on Map
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
