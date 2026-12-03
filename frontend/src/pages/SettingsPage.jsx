import { useState } from 'react';
import { User, Store, Globe, HelpCircle, Loader2, Check } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGES } from '../i18n/translations';

const SHOP_CATEGORIES = [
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

export default function SettingsPage() {
  const { user, shop, setUser, setShop, language, changeLanguage, t } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState('profile');
  const [saving, setSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    mobile: user?.mobile || '',
    currentPassword: '',
    newPassword: '',
  });

  const [shopForm, setShopForm] = useState({
    name: shop?.name || '',
    category: shop?.category || 'Grocery / Kirana',
    address: shop?.address || '',
    phone: shop?.phone || '',
    gstNumber: shop?.gstNumber || '',
    upiId: shop?.upiId || '',
    defaultGstPercent: String(shop?.defaultGstPercent ?? 5),
    invoicePrefix: shop?.invoicePrefix || 'SD',
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/settings/profile', profileForm);
      setUser(data.user);
      setProfileForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      showToast(data.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveShop = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/settings/shop', shopForm);
      setShop(data.shop);
      showToast(data.message);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { key: 'profile', label: t.settings.profileTab, icon: User },
    { key: 'shop', label: t.settings.shopTab, icon: Store },
    { key: 'language', label: t.settings.languageTab, icon: Globe },
    { key: 'help', label: t.settings.helpTab, icon: HelpCircle },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.settings.title}</h1>
        <p className="text-sm text-slate-500">Manage your profile, shop preferences, language, and help resources</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                tab === item.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">User Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shopkeeper Name</label>
              <input
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={profileForm.mobile}
                onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-800 mb-3">Change Password (Optional)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  value={profileForm.currentPassword}
                  onChange={(e) => setProfileForm({ ...profileForm, currentPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  value={profileForm.newPassword}
                  onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Profile</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'shop' && (
        <form onSubmit={handleSaveShop} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Shop Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
              <input
                type="text"
                value={shopForm.name}
                onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={shopForm.category}
                onChange={(e) => setShopForm({ ...shopForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {SHOP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Phone</label>
              <input
                type="tel"
                value={shopForm.phone}
                onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={shopForm.gstNumber}
                onChange={(e) => setShopForm({ ...shopForm, gstNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">UPI ID (Optional)</label>
              <input
                type="text"
                value={shopForm.upiId}
                onChange={(e) => setShopForm({ ...shopForm, upiId: e.target.value })}
                placeholder="yourshop@upi"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Default GST %</label>
                <input
                  type="number"
                  min="0"
                  max="28"
                  value={shopForm.defaultGstPercent}
                  onChange={(e) => setShopForm({ ...shopForm, defaultGstPercent: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Prefix</label>
                <input
                  type="text"
                  maxLength={10}
                  value={shopForm.invoicePrefix}
                  onChange={(e) => setShopForm({ ...shopForm, invoicePrefix: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Address</label>
              <textarea
                rows={2}
                value={shopForm.address}
                onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Shop Settings</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'language' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Preferred Language</h2>
          <p className="text-sm text-slate-500">
            Choose the language for navigation, buttons, forms, and labels. Saved automatically to your profile.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  changeLanguage(lang.code);
                  showToast(`Language changed to ${lang.label}`);
                }}
                className={`flex items-center justify-between p-4 rounded-2xl border text-left transition-all ${
                  language === lang.code
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                }`}
              >
                <div>
                  <div className="font-bold text-base">{lang.label}</div>
                  <div className="text-xs text-slate-500">{lang.short}</div>
                </div>
                {language === lang.code && <Check className="w-5 h-5 text-emerald-600" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'help' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900">Help & Support</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900">1. Fast Billing / POS</h3>
              <p className="text-slate-600">
                Search products by name or SKU, add to cart, apply discounts or GST, and generate printable or PDF
                invoices. Stock reduces automatically.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900">2. Digital Udhar Khata</h3>
              <p className="text-slate-600">
                Select a customer and choose "Udhar" during billing, or add manual credit in Digital Khata. Send
                one-click WhatsApp reminders and record partial or full payments.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900">3. Profit Calculation</h3>
              <p className="text-slate-600">
                SmartDukaan calculates Estimated Net Profit as Sales Revenue minus Cost of Goods Sold (COGS) and
                recorded shop expenses.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900">4. Support Contact</h3>
              <p className="text-slate-600">
                Need help setting up your shop? Reach SmartDukaan Support at{' '}
                <span className="font-semibold text-emerald-700">support@smartdukaan.in</span>.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
