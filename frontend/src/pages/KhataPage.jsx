import { useEffect, useState } from 'react';
import {
  BookOpen,
  Search,
  IndianRupee,
  Plus,
  MessageCircle,
  FileText,
  Copy,
  Loader2,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDateTime, buildWhatsAppReminderUrl } from '../utils/format';
import Modal from '../components/Modal';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

export default function KhataPage() {
  const [customers, setCustomers] = useState([]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [search, setSearch] = useState('');
  const [pendingOnly, setPendingOnly] = useState(true);
  const [loading, setLoading] = useState(true);

  const [paymentModal, setPaymentModal] = useState(null); // { customer, mode: 'payment' | 'credit' }
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [ledgerModal, setLedgerModal] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const { shop, t } = useAuth();
  const { showToast } = useToast();

  const loadKhata = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/customers', {
        params: {
          q: search || undefined,
          hasCredit: pendingOnly ? 'true' : undefined,
        },
      });
      setCustomers(data.customers || []);
      setTotalOutstanding(data.totalOutstanding || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadKhata, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, pendingOnly]);

  const openTransactionModal = (customer, mode) => {
    setPaymentModal({ customer, mode });
    setAmount(mode === 'payment' ? String(customer.totalCreditBalance || '') : '');
    setPaymentMethod('Cash');
    setNote('');
  };

  const handleTransactionSubmit = async (e) => {
    e.preventDefault();
    if (!paymentModal) return;
    const { customer, mode } = paymentModal;
    const numAmount = Number(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      showToast('Enter a valid positive amount.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'payment') {
        const { data } = await api.post(`/customers/${customer._id}/payments`, {
          amount: numAmount,
          paymentMethod,
          note,
        });
        showToast(data.message);
      } else {
        const { data } = await api.post(`/customers/${customer._id}/credit`, {
          amount: numAmount,
          note,
        });
        showToast(data.message);
      }
      setPaymentModal(null);
      loadKhata();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openLedger = async (customer) => {
    setLedgerModal({ customer, ledger: [], sales: [] });
    setLedgerLoading(true);
    try {
      const { data } = await api.get(`/customers/${customer._id}/ledger`);
      setLedgerModal(data);
    } catch (err) {
      showToast(err.message, 'error');
      setLedgerModal(null);
    } finally {
      setLedgerLoading(false);
    }
  };

  const copyReminder = (customer) => {
    const msg = `Namaste ${customer.name} ji, friendly reminder from ${shop?.name || 'SmartDukaan'}: your pending Udhar balance is Rs. ${Number(customer.totalCreditBalance).toLocaleString('en-IN')}. Please pay at your convenience. Thank you!`;
    navigator.clipboard.writeText(msg);
    showToast('Reminder message copied!');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.khata.title}</h1>
        <p className="text-sm text-slate-500">{t.khata.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title={t.khata.totalPending}
          value={formatINR(totalOutstanding)}
          icon={IndianRupee}
          tone={totalOutstanding > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          title="Customers Shown"
          value={customers.length}
          icon={BookOpen}
          tone="navy"
        />
        <StatCard
          title="Pending Accounts"
          value={customers.filter((c) => c.totalCreditBalance > 0).length}
          icon={BookOpen}
          tone="blue"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3 justify-between items-center">
        <div className="relative flex-1 w-full sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Khata by customer name or mobile..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setPendingOnly(true)}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-semibold ${
              pendingOnly ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Pending Udhar Only
          </button>
          <button
            type="button"
            onClick={() => setPendingOnly(false)}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-semibold ${
              !pendingOnly ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            All Customers
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : customers.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No pending Udhar accounts"
          description="All customer balances are settled, or switch to 'All Customers' to add credit."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Customer</th>
                  <th className="text-right px-4 py-3 font-semibold">Total Paid</th>
                  <th className="text-right px-4 py-3 font-semibold">Pending Balance</th>
                  <th className="text-right px-4 py-3 font-semibold">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.mobile} {c.address ? `• ${c.address}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                      {formatINR(c.totalPaidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                          c.totalCreditBalance > 0
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {formatINR(c.totalCreditBalance)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {c.totalCreditBalance > 0 && (
                          <button
                            type="button"
                            onClick={() => openTransactionModal(c, 'payment')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            {t.khata.recordPayment}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openTransactionModal(c, 'credit')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          <Plus className="w-3 h-3" /> {t.khata.addUdhar}
                        </button>
                        <button
                          type="button"
                          onClick={() => openLedger(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5" /> {t.khata.viewLedger}
                        </button>
                        {c.totalCreditBalance > 0 && (
                          <>
                            <a
                              href={buildWhatsAppReminderUrl(c, shop?.name)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 text-xs font-semibold"
                              title="Send WhatsApp Reminder"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => copyReminder(c)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500"
                              title="Copy reminder text"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payment / Credit Modal */}
      <Modal
        open={Boolean(paymentModal)}
        onClose={() => setPaymentModal(null)}
        title={
          paymentModal?.mode === 'payment'
            ? `Record Payment — ${paymentModal?.customer?.name}`
            : `Add Udhar Credit — ${paymentModal?.customer?.name}`
        }
      >
        {paymentModal && (
          <form onSubmit={handleTransactionSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between">
              <span className="text-slate-600">Current Pending Balance:</span>
              <span className="font-bold text-slate-900">
                {formatINR(paymentModal.customer.totalCreditBalance)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={paymentModal.mode === 'payment' ? paymentModal.customer.totalCreditBalance : undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            {paymentModal.mode === 'payment' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note (Optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={paymentModal.mode === 'payment' ? 'e.g. Paid via UPI' : 'e.g. Monthly groceries'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t.common.save}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Customer Ledger Modal */}
      <Modal
        open={Boolean(ledgerModal)}
        onClose={() => setLedgerModal(null)}
        title={ledgerModal ? `Khata Ledger — ${ledgerModal.customer.name}` : ''}
        maxWidth="max-w-2xl"
      >
        {ledgerLoading ? (
          <LoadingSpinner />
        ) : (
          ledgerModal && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Total Purchases</div>
                  <div className="text-sm font-bold text-slate-900">
                    {formatINR(ledgerModal.customer.totalPurchasesAmount)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs text-emerald-700">Total Paid</div>
                  <div className="text-sm font-bold text-emerald-800">
                    {formatINR(ledgerModal.customer.totalPaidAmount)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-xs text-amber-700">Pending Udhar</div>
                  <div className="text-sm font-bold text-amber-900">
                    {formatINR(ledgerModal.customer.totalCreditBalance)}
                  </div>
                </div>
              </div>

              <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                Credit & Payment History
              </h4>
              {ledgerModal.ledger.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center">No Khata entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {ledgerModal.ledger.map((entry) => (
                    <div key={entry._id} className="flex items-center justify-between p-3 text-sm bg-white">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            entry.type === 'payment'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {entry.type === 'payment' ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            {entry.type === 'payment' ? `Payment (${entry.paymentMethod})` : 'Udhar Given'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {entry.note || '—'} • {formatDateTime(entry.transactionDate)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`font-bold tabular-nums ${
                            entry.type === 'payment' ? 'text-emerald-700' : 'text-amber-800'
                          }`}
                        >
                          {entry.type === 'payment' ? '-' : '+'} {formatINR(entry.amount)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Bal: {formatINR(entry.balanceAfter)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
