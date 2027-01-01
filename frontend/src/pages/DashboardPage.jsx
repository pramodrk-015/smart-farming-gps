import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Tractor,
  Maximize2,
  LocateFixed,
  Navigation,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
} from 'lucide-react';
import FarmMap from '../components/FarmMap.jsx';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCoord, getCurrentDevicePosition, googleMapsNavUrl } from '../utils/geo.js';

export default function DashboardPage() {
  const { user, setUser } = useAuth();
  const [fields, setFields] = useState([]);
  const [tractors, setTractors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [gpsMessage, setGpsMessage] = useState('');
  const [currentGps, setCurrentGps] = useState(user?.latestGps?.latitude != null ? user.latestGps : null);
  const [focusCoord, setFocusCoord] = useState(null);
  const [selectedFieldId, setSelectedFieldId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [fRes, tRes] = await Promise.all([api.getFields({}), api.getTractors({})]);
      setFields(fRes.fields || []);
      setTractors(tRes.tractors || []);
    } catch (err) {
      setGpsError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleGetMyLocation = async () => {
    setGpsError('');
    setGpsMessage('');
    setGpsLoading(true);
    try {
      const pos = await getCurrentDevicePosition();
      setCurrentGps(pos);
      setFocusCoord({ lat: pos.latitude, lng: pos.longitude, zoom: 17 });
      const saved = await api.saveLocation({
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
      });
      if (saved.user) setUser(saved.user);
      setGpsMessage(
        `GPS locked & saved: ${formatCoord(pos.latitude, 6)}, ${formatCoord(pos.longitude, 6)} (±${pos.accuracy} m)`
      );
    } catch (err) {
      setGpsError(err.message);
    } finally {
      setGpsLoading(false);
    }
  };

  const totalAcres = fields.reduce((s, f) => s + Number(f.areaAcres || 0), 0);
  const trackingCount = tractors.filter((t) => t.trackingEnabled).length;

  return (
    <div className="space-y-6">
      {/* Hero Banner with Big Farmer-Friendly GPS Button */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-farm-900 via-farm-700 to-earth-700 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-farm-200">
              Farmer Dashboard
            </p>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              Welcome back, {user?.name?.split(' ')[0] || 'Farmer'}!
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-farm-100">
              Use your device GPS to pin agricultural fields, save land boundaries in acres, and send exact driving directions to tractor operators.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleGetMyLocation}
              disabled={gpsLoading}
              className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-white px-6 py-4 text-base font-extrabold text-farm-900 shadow-lg transition hover:bg-earth-100 disabled:opacity-70"
            >
              {gpsLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-farm-700" />
              ) : (
                <LocateFixed className="h-5 w-5 text-blue-600" />
              )}
              {gpsLoading ? 'Getting GPS...' : 'Get My Field Location'}
            </button>
            <Link
              to="/fields"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-white/40 bg-white/10 px-5 py-4 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Plus className="h-5 w-5" />
              Add New Field
            </Link>
          </div>
        </div>
      </section>

      {/* GPS Feedback Banners */}
      {gpsError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <div className="font-extrabold">GPS Location Error</div>
            <p className="mt-0.5 font-medium">{gpsError}</p>
          </div>
        </div>
      )}
      {gpsMessage && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-farm-300 bg-farm-100 p-4 text-sm font-bold text-farm-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-farm-700" />
            <span>{gpsMessage}</span>
          </div>
          <Link
            to={`/fields?lat=${currentGps?.latitude}&lng=${currentGps?.longitude}`}
            className="shrink-0 rounded-xl bg-farm-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-farm-800"
          >
            Save as Field →
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-farm p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">Registered Fields</div>
              <div className="mt-1 text-3xl font-extrabold text-farm-800">{fields.length}</div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-farm-100 text-farm-700">
              <MapPin className="h-6 w-6" />
            </div>
          </div>
        </div>
        <div className="card-farm p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">Total Land Area</div>
              <div className="mt-1 text-3xl font-extrabold text-earth-700">
                {totalAcres.toFixed(2)} <span className="text-base font-bold">acres</span>
              </div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-earth-100 text-earth-700">
              <Maximize2 className="h-6 w-6" />
            </div>
          </div>
        </div>
        <div className="card-farm p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">Registered Tractors</div>
              <div className="mt-1 text-3xl font-extrabold text-slate-900">
                {tractors.length}{' '}
                <span className="text-xs font-bold text-farm-600">({trackingCount} live)</span>
              </div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Tractor className="h-6 w-6" />
            </div>
          </div>
        </div>
        <div className="card-farm p-5">
          <div className="text-xs font-bold uppercase text-slate-500">Latest GPS Coordinates</div>
          {currentGps?.latitude != null ? (
            <div className="mt-1.5">
              <div className="font-mono text-sm font-extrabold text-blue-700">
                {formatCoord(currentGps.latitude, 5)}, {formatCoord(currentGps.longitude, 5)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {currentGps.accuracy ? `Accuracy ±${currentGps.accuracy} m` : 'Saved location'}
              </div>
            </div>
          ) : (
            <div className="mt-2 text-xs font-medium text-slate-400">
              Tap "Get My Field Location" to capture coordinates.
            </div>
          )}
        </div>
      </section>

      {/* Main Interactive Map */}
      <section className="card-farm p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Interactive Field &amp; Tractor GPS Map</h2>
            <p className="text-xs text-slate-500">
              Green polygons show saved field boundaries; orange dashed lines connect tractors to their assigned fields.
            </p>
          </div>
          <Link to="/search" className="btn-outline-farm py-2 text-xs">
            Search All Fields
          </Link>
        </div>
        <FarmMap
          fields={fields}
          tractors={tractors}
          currentGps={currentGps}
          selectedFieldId={selectedFieldId}
          focusCoord={focusCoord}
          height="440px"
          onSelectField={(f) => setSelectedFieldId(f._id)}
        />
      </section>

      {/* Saved Fields List */}
      <section className="card-farm p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">Saved Field Locations ({fields.length})</h2>
          <Link to="/fields" className="btn-farm py-2 text-xs">
            Manage Fields
          </Link>
        </div>
        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading your fields...</div>
        ) : fields.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-farm-200 p-8 text-center">
            <MapPin className="mx-auto h-10 w-10 text-farm-400" />
            <h3 className="mt-2 font-bold text-slate-800">No fields saved yet</h3>
            <p className="mt-1 text-sm text-slate-500">
              Click "Get My Field Location" above or head to My Fields to register your first plot.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <th className="pb-3">Field ID / Name</th>
                  <th className="pb-3">Village &amp; District</th>
                  <th className="pb-3">Crop &amp; Soil</th>
                  <th className="pb-3">Area</th>
                  <th className="pb-3">GPS Coordinates</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fields.map((f) => (
                  <tr key={f._id} className="hover:bg-farm-50/70">
                    <td className="py-3 pr-3">
                      <div className="text-[11px] font-extrabold text-farm-700">{f.fieldId}</div>
                      <div className="font-bold text-slate-900">{f.fieldName}</div>
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      {f.village}, {f.district}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-farm-100 px-2.5 py-0.5 text-xs font-bold text-farm-800">
                        {f.cropType}
                      </span>
                      <div className="mt-0.5 text-xs text-slate-500">{f.soilType}</div>
                    </td>
                    <td className="py-3 pr-3 font-bold text-earth-700">{f.areaAcres} ac</td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-700">
                      {formatCoord(f.latitude, 5)}, {formatCoord(f.longitude, 5)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFieldId(f._id);
                            setFocusCoord({ lat: f.latitude, lng: f.longitude, zoom: 17 });
                            window.scrollTo({ top: 380, behavior: 'smooth' });
                          }}
                          className="rounded-lg border border-farm-300 bg-white px-2.5 py-1.5 text-xs font-bold text-farm-700 hover:bg-farm-50"
                        >
                          Show Map
                        </button>
                        <a
                          href={googleMapsNavUrl(f.latitude, f.longitude, currentGps?.latitude, currentGps?.longitude)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-earth-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-earth-700"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Navigate
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
