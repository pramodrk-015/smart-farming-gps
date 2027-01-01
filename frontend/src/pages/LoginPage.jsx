import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Lock, Mail, AlertCircle, MapPin, Tractor } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await login(form);
      navigate(res.user.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-farm-900 via-farm-800 to-earth-800 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-12">
        {/* Left Highlight Panel */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-farm-800 to-farm-950 p-8 text-white md:col-span-5 md:flex">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-farm-400 to-earth-400 text-farm-950">
                <Sprout className="h-7 w-7" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold leading-tight">Smart Farming</h1>
                <p className="text-xs font-semibold text-farm-200">GPS Field &amp; Tractor System</p>
              </div>
            </div>
            <h2 className="mb-3 text-2xl font-extrabold leading-snug">
              Map Your Fields. Guide Your Tractors With Precision.
            </h2>
            <p className="text-sm text-farm-100/90">
              Capture accurate GPS coordinates, trace field boundaries in acres, and send tractor operators straight to the right plot.
            </p>
          </div>
          <div className="space-y-3 rounded-2xl bg-white/10 p-4 text-xs">
            <div className="flex items-center gap-2 font-bold text-earth-300">
              <MapPin className="h-4 w-4" /> Real HTML5 GPS + Leaflet Maps
            </div>
            <div className="flex items-center gap-2 font-bold text-farm-200">
              <Tractor className="h-4 w-4" /> Live Tractor Dispatch &amp; Tracking
            </div>
            <div className="border-t border-white/15 pt-2 text-farm-100/80">
              <div className="font-bold text-white">Seeded Accounts (after running seed.js):</div>
              <div>Farmer: ramesh@smartfarm.in / password</div>
              <div>Admin: admin@smartfarm.in / password</div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="p-6 sm:p-10 md:col-span-7">
          <div className="mb-6 flex items-center gap-2 md:hidden">
            <Sprout className="h-7 w-7 text-farm-600" />
            <span className="text-xl font-extrabold text-farm-900">Smart Farming GPS</span>
          </div>
          <h3 className="text-2xl font-extrabold text-slate-900">Farmer &amp; Admin Login</h3>
          <p className="mt-1 text-sm text-slate-500">Sign in to access your saved field locations and tractors.</p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label-farm">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="email"
                  className="input-farm pl-11"
                  placeholder="farmer@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label-farm">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="password"
                  className="input-farm pl-11"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-farm-lg w-full">
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setForm({ email: 'ramesh@smartfarm.in', password: 'password' })}
              className="flex-1 rounded-xl border border-farm-200 bg-farm-50 px-3 py-2 text-xs font-bold text-farm-800 hover:bg-farm-100"
            >
              Fill Demo Farmer
            </button>
            <button
              type="button"
              onClick={() => setForm({ email: 'admin@smartfarm.in', password: 'password' })}
              className="flex-1 rounded-xl border border-earth-200 bg-earth-50 px-3 py-2 text-xs font-bold text-earth-800 hover:bg-earth-100"
            >
              Fill Demo Admin
            </button>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New farmer?{' '}
            <Link to="/register" className="font-bold text-farm-700 hover:underline">
              Create your free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
