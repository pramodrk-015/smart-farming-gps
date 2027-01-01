import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, AlertCircle, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    village: '',
    district: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: form.name,
        mobile: form.mobile,
        email: form.email,
        village: form.village,
        district: form.district,
        password: form.password,
      });
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-farm-900 via-farm-800 to-earth-800 p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-10">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-farm-600 text-white">
            <Sprout className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Farmer Registration</h1>
            <p className="text-sm text-slate-500">Save multiple fields, GPS boundaries &amp; dispatch tractors.</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-farm">Full Name *</label>
            <input
              type="text"
              className="input-farm"
              placeholder="e.g. Ramesh Gowda"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Mobile Number *</label>
            <input
              type="tel"
              className="input-farm"
              placeholder="+91 98450 00000"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Email Address *</label>
            <input
              type="email"
              className="input-farm"
              placeholder="ramesh@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-farm">Village</label>
            <input
              type="text"
              className="input-farm"
              placeholder="e.g. Maddur"
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
            />
          </div>
          <div>
            <label className="label-farm">District</label>
            <input
              type="text"
              className="input-farm"
              placeholder="e.g. Mandya"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
            />
          </div>
          <div>
            <label className="label-farm">Password *</label>
            <input
              type="password"
              className="input-farm"
              placeholder="Min. 6 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              minLength={6}
            />
          </div>
          <div>
            <label className="label-farm">Confirm Password *</label>
            <input
              type="password"
              className="input-farm"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              required
            />
          </div>

          <div className="sm:col-span-2 mt-2">
            <button type="submit" disabled={submitting} className="btn-farm-lg w-full">
              <UserPlus className="h-5 w-5" />
              {submitting ? 'Creating Account...' : 'Create Farmer Account'}
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-farm-700 hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
