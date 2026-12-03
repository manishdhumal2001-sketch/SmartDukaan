import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Loader2 } from 'lucide-react';
import Logo from '../components/Logo';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEFAULT_CATEGORIES = [
  'Grocery / Kirana',
  'Medical / Pharmacy',
  'Clothing & Apparel',
  'Electronics & Mobile',
  'General Store',
  'Bakery & Dairy',
  'Hardware & Paints',
  'Stationery & Books',
  'Other',
];

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    shopName: '',
    mobile: '',
    email: '',
    password: '',
    shopCategory: 'Grocery / Kirana',
    shopAddress: '',
  });
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { register, t, language } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/auth/categories').then((res) => {
      if (res.data?.categories?.length) setCategories(res.data.categories);
    }).catch(() => {});
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ ...form, preferredLanguage: language });
      showToast('Shop registered successfully! Welcome to SmartDukaan.');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 flex flex-col justify-center items-center p-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-6">
          <Logo dark />
        </div>

        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">{t.auth.registerTitle}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.auth.registerSubtitle}</p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.name} *</label>
              <input
                type="text"
                value={form.name}
                onChange={handleChange('name')}
                placeholder="e.g. Rajesh Sharma"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.shopName} *</label>
              <input
                type="text"
                value={form.shopName}
                onChange={handleChange('shopName')}
                placeholder="e.g. Ganesh Kirana Store"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.mobile} *</label>
              <input
                type="tel"
                value={form.mobile}
                onChange={handleChange('mobile')}
                placeholder="10-digit mobile number"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.shopCategory} *</label>
              <select
                value={form.shopCategory}
                onChange={handleChange('shopCategory')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.email} *</label>
              <input
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="shop@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.password} *</label>
              <input
                type="password"
                value={form.password}
                onChange={handleChange('password')}
                placeholder="Min 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.shopAddress} *</label>
              <textarea
                rows={2}
                value={form.shopAddress}
                onChange={handleChange('shopAddress')}
                placeholder="Shop number, street, city, state"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                <span>{t.auth.createAccount}</span>
              </button>
            </div>
          </form>

          <p className="text-center text-sm text-slate-600 mt-5">
            {t.auth.haveAccount}{' '}
            <Link to="/login" className="font-semibold text-emerald-600 hover:text-emerald-700">
              {t.auth.loginNow}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
