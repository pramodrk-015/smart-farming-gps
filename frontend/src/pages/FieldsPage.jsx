import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LocateFixed,
  MapPin,
  Pentagon,
  Undo2,
  Trash2,
  Save,
  Navigation,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PlusCircle,
} from 'lucide-react';
import FarmMap from '../components/FarmMap.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  calculatePolygonAreaAcres,
  calculatePolygonAreaSqMeters,
  calculatePolygonCentroid,
  formatCoord,
  getCurrentDevicePosition,
  googleMapsNavUrl,
} from '../utils/geo.js';

const SOIL_TYPES = ['Alluvial', 'Black Cotton', 'Red Loamy', 'Clay', 'Sandy Loam', 'Laterite', 'Mixed'];
const WATER_TYPES = ['Borewell', 'Canal Irrigation', 'Drip Irrigation', 'Rain-fed', 'River / Stream', 'Farm Pond', 'Mixed'];

function emptyForm(user, lat = '', lng = '') {
  return {
    id: null,
    farmerName: user?.name || '',
    fieldId: '',
    fieldName: '',
    village: user?.village || '',
    district: user?.district || '',
    areaAcres: '',
    soilType: 'Red Loamy',
    cropType: '',
    waterAvailability: 'Borewell',
    latitude: lat,
    longitude: lng,
    gpsAccuracyMeters: null,
    notes: '',
  };
}

export default function FieldsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [fields, setFields] = useState([]);
  const [form, setForm] = useState(() =>
    emptyForm(user, searchParams.get('lat') || '', searchParams.get('lng') || '')
  );
  const [boundary, setBoundary] = useState([]);
  const [mapMode, setMapMode] = useState('pick'); // 'pick' | 'draw' | 'view'
  const [currentGps, setCurrentGps] = useState(user?.latestGps?.latitude != null ? user.latestGps : null);
  const [focusCoord, setFocusCoord] = useState(
    searchParams.get('lat')
      ? { lat: Number(searchParams.get('lat')), lng: Number(searchParams.get('lng')), zoom: 17 }
      : null
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadFields = useCallback(async () => {
    try {
      const res = await api.getFields({});
      setFields(res.fields || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const calcAcres = boundary.length >= 3 ? calculatePolygonAreaAcres(boundary) : 0;
  const calcSqM = boundary.length >= 3 ? Math.round(calculatePolygonAreaSqMeters(boundary)) : 0;

  const handleGetGps = async () => {
    setError('');
    setSuccess('');
    setGpsLoading(true);
    try {
      const pos = await getCurrentDevicePosition();
      setCurrentGps(pos);
      setFocusCoord({ lat: pos.latitude, lng: pos.longitude, zoom: 18 });
      setForm((prev) => ({
        ...prev,
        latitude: pos.latitude,
        longitude: pos.longitude,
        gpsAccuracyMeters: pos.accuracy,
      }));
      setSuccess(
        `GPS location captured (${formatCoord(pos.latitude, 6)}, ${formatCoord(pos.longitude, 6)}, ±${pos.accuracy} m). Confirm details and click Save Field.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setGpsLoading(false);
    }
  };

  const handleAddGpsCorner = async () => {
    setError('');
    setGpsLoading(true);
    try {
      const pos = await getCurrentDevicePosition();
      setCurrentGps(pos);
      const next = [...boundary, { lat: pos.latitude, lng: pos.longitude }];
      setBoundary(next);
      setFocusCoord({ lat: pos.latitude, lng: pos.longitude, zoom: 18 });
      const area = calculatePolygonAreaAcres(next);
      if (area > 0) {
        setForm((prev) => ({ ...prev, areaAcres: area }));
      }
      if (!form.latitude) {
        setForm((prev) => ({ ...prev, latitude: pos.latitude, longitude: pos.longitude }));
      }
      setSuccess(`Added boundary corner #${next.length} using device GPS.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGpsLoading(false);
    }
  };

  const handleMapClick = useCallback(
    (coord) => {
      if (mapMode === 'pick') {
        setForm((prev) => ({
          ...prev,
          latitude: coord.lat,
          longitude: coord.lng,
          gpsAccuracyMeters: null,
        }));
        setSuccess(`Pinned field center at ${formatCoord(coord.lat, 6)}, ${formatCoord(coord.lng, 6)}.`);
      } else if (mapMode === 'draw') {
        setBoundary((prev) => {
          const next = [...prev, coord];
          if (next.length >= 3) {
            const area = calculatePolygonAreaAcres(next);
            const centroid = calculatePolygonCentroid(next);
            setForm((f) => ({
              ...f,
              areaAcres: area,
              latitude: f.latitude || centroid.lat,
              longitude: f.longitude || centroid.lng,
            }));
          }
          return next;
        });
      }
    },
    [mapMode]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (form.latitude === '' || form.longitude === '') {
      setError('Please click "Get My Field Location" or tap the map to capture GPS coordinates first.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        areaAcres: Number(form.areaAcres || calcAcres || 0),
        boundaryPoints: boundary,
      };
      const res = form.id
        ? await api.updateField(form.id, payload)
        : await api.createField(payload);

      setSuccess(res.message);
      setForm(emptyForm(user));
      setBoundary([]);
      await loadFields();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (f) => {
    setForm({
      id: f._id,
      farmerName: f.farmerName,
      fieldId: f.fieldId,
      fieldName: f.fieldName,
      village: f.village,
      district: f.district,
      areaAcres: f.areaAcres,
      soilType: f.soilType,
      cropType: f.cropType,
      waterAvailability: f.waterAvailability,
      latitude: f.latitude,
      longitude: f.longitude,
      gpsAccuracyMeters: f.gpsAccuracyMeters,
      notes: f.notes || '',
    });
    setBoundary(f.boundaryPoints || []);
    setFocusCoord({ lat: f.latitude, lng: f.longitude, zoom: 17 });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this registered agricultural field?')) return;
    try {
      await api.deleteField(id);
      setSuccess('Field removed.');
      await loadFields();
    } catch (err) {
      setError(err.message);
    }
  };

  const pickedCoord =
    form.latitude !== '' && form.longitude !== ''
      ? { lat: Number(form.latitude), lng: Number(form.longitude) }
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Agricultural Field Management &amp; GPS</h1>
          <p className="text-sm text-slate-500">
            Capture exact GPS coordinates, draw field boundaries, calculate acres, and store plot records in MongoDB.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGetGps}
          disabled={gpsLoading}
          className="btn-farm-lg"
        >
          {gpsLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
          {gpsLoading ? 'Locating...' : 'Get My Field Location'}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-farm-300 bg-farm-100 p-4 text-sm font-bold text-farm-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-farm-700" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Field Form */}
        <form onSubmit={handleSubmit} className="card-farm space-y-4 p-5 sm:p-6 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {form.id ? `Edit Field (${form.fieldId})` : 'Register New Field'}
            </h2>
            {form.id && (
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm(user));
                  setBoundary([]);
                }}
                className="text-xs font-bold text-slate-500 hover:text-red-600"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-farm">Farmer Name *</label>
              <input
                className="input-farm"
                value={form.farmerName}
                onChange={(e) => setForm({ ...form, farmerName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Field ID (auto if blank)</label>
              <input
                className="input-farm uppercase"
                placeholder="e.g. FLD-MND-105"
                value={form.fieldId}
                onChange={(e) => setForm({ ...form, fieldId: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-farm">Field Name *</label>
              <input
                className="input-farm"
                placeholder="e.g. East Canal Sugarcane Plot"
                value={form.fieldName}
                onChange={(e) => setForm({ ...form, fieldName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Village *</label>
              <input
                className="input-farm"
                placeholder="e.g. Maddur"
                value={form.village}
                onChange={(e) => setForm({ ...form, village: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">District *</label>
              <input
                className="input-farm"
                placeholder="e.g. Mandya"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Crop Type *</label>
              <input
                className="input-farm"
                placeholder="e.g. Paddy, Sugarcane"
                value={form.cropType}
                onChange={(e) => setForm({ ...form, cropType: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Land Area (Acres) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="input-farm"
                placeholder={calcAcres ? `${calcAcres}` : 'e.g. 3.5'}
                value={form.areaAcres}
                onChange={(e) => setForm({ ...form, areaAcres: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Soil Type</label>
              <select
                className="input-farm"
                value={form.soilType}
                onChange={(e) => setForm({ ...form, soilType: e.target.value })}
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-farm">Water Availability</label>
              <select
                className="input-farm"
                value={form.waterAvailability}
                onChange={(e) => setForm({ ...form, waterAvailability: e.target.value })}
              >
                {WATER_TYPES.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-farm">Latitude *</label>
              <input
                type="number"
                step="0.000001"
                className="input-farm font-mono"
                placeholder="12.584200"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-farm">Longitude *</label>
              <input
                type="number"
                step="0.000001"
                className="input-farm font-mono"
                placeholder="77.043900"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-farm">Tractor Access / Notes</label>
              <textarea
                rows={2}
                className="input-farm"
                placeholder="Gate landmark, road width, irrigation schedule..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          {calcAcres > 0 && (
            <div className="rounded-xl border border-earth-200 bg-earth-50 p-3 text-xs font-bold text-earth-800">
              Drawn Boundary Area: <span className="text-sm">{calcAcres} acres</span> ({calcSqM.toLocaleString()} sq.m ·{' '}
              {boundary.length} GPS corners)
            </div>
          )}

          <button type="submit" disabled={saving} className="btn-farm-lg w-full">
            <Save className="h-5 w-5" />
            {saving ? 'Saving to Database...' : form.id ? 'Update Field Record' : 'Confirm & Save Field'}
          </button>
        </form>

        {/* Interactive Boundary Drawing Map */}
        <div className="card-farm flex flex-col gap-3 p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMapMode('pick')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                mapMode === 'pick'
                  ? 'bg-farm-600 text-white shadow'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-farm-50'
              }`}
            >
              <MapPin className="h-4 w-4" /> Set Center Pin
            </button>
            <button
              type="button"
              onClick={() => setMapMode('draw')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                mapMode === 'draw'
                  ? 'bg-earth-600 text-white shadow'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-earth-50'
              }`}
            >
              <Pentagon className="h-4 w-4" /> Draw Boundary ({boundary.length} pts)
            </button>
            <button
              type="button"
              onClick={handleAddGpsCorner}
              disabled={gpsLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              <PlusCircle className="h-4 w-4" /> Add GPS Corner
            </button>
            {boundary.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setBoundary((p) => p.slice(0, -1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </button>
                <button
                  type="button"
                  onClick={() => setBoundary([])}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </>
            )}
          </div>

          <FarmMap
            fields={fields}
            currentGps={currentGps}
            selectedFieldId={form.id}
            focusCoord={focusCoord}
            pickedCoord={pickedCoord}
            boundaryPoints={boundary}
            mode={mapMode}
            onMapClick={handleMapClick}
            height="500px"
          />

          <p className="text-xs text-slate-500">
            Tip: Switch to <b>Satellite View</b> (top-right button on map) to see real farm borders clearly when placing boundary corners.
          </p>
        </div>
      </div>

      {/* Saved Fields Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">Your Registered Fields ({fields.length})</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {fields.map((f) => (
            <article key={f._id} className="card-farm flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-farm-100 px-2.5 py-0.5 text-[11px] font-extrabold text-farm-800">
                      {f.fieldId}
                    </span>
                    <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">{f.fieldName}</h3>
                  </div>
                  <span className="rounded-xl bg-earth-100 px-2.5 py-1 text-xs font-extrabold text-earth-800">
                    {f.areaAcres} ac
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {f.village}, {f.district} · <span className="font-semibold">{f.farmerName}</span>
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-farm-50/80 p-3 text-xs">
                  <div><span className="text-slate-500">Crop:</span> <b>{f.cropType}</b></div>
                  <div><span className="text-slate-500">Soil:</span> <b>{f.soilType}</b></div>
                  <div className="col-span-2"><span className="text-slate-500">Water:</span> <b>{f.waterAvailability}</b></div>
                  <div className="col-span-2 font-mono text-[11px] text-blue-700">
                    GPS: {formatCoord(f.latitude, 6)}, {formatCoord(f.longitude, 6)}
                  </div>
                </div>
                {f.boundaryPoints?.length >= 3 && (
                  <p className="mt-2 text-xs font-semibold text-farm-700">
                    Boundary saved: {f.boundaryPoints.length} corners (~{f.calculatedAreaAcres} ac)
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <a
                  href={googleMapsNavUrl(f.latitude, f.longitude, currentGps?.latitude, currentGps?.longitude)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-farm flex-1 py-2 text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" /> Navigate
                </a>
                <button
                  type="button"
                  onClick={() => handleEdit(f)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(f._id)}
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
