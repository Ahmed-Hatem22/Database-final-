import React, { useEffect, useState } from 'react';
import { Plus, Pencil, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, formatMoney, formatDateTime } from '../../api/client';

const EMPTY_PROMO = {
  code: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: '10',
  minOrderAmount: '0',
  maxUses: '',
  expiresAt: '',
  isActive: true,
};

export default function AdminPromosPage() {
  const [promos, setPromos] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PROMO);
  const [banner, setBanner] = useState(null);
  const [saving, setSaving] = useState(false);

  async function loadPromos() {
    try {
      const res = await apiRequest('/admin/promo-codes');
      setPromos(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    loadPromos();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_PROMO);
    setShowModal(true);
  }

  function openEdit(p) {
    setEditing(p);
    setForm({
      code: p.code,
      description: p.description || '',
      discountType: p.discountType,
      discountValue: String(p.discountValue),
      minOrderAmount: String(p.minOrderAmount),
      maxUses: p.maxUses === null ? '' : String(p.maxUses),
      expiresAt: p.expiresAt ? new Date(p.expiresAt).toISOString().slice(0, 16) : '',
      isActive: p.isActive,
    });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const payload = {
        ...form,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        maxUses: form.maxUses === '' ? null : Number(form.maxUses),
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      };
      if (editing) {
        await apiRequest(`/admin/promo-codes/${editing.promoCodeId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setBanner({ type: 'success', message: `Updated promo code ${form.code.toUpperCase()}.` });
      } else {
        await apiRequest('/admin/promo-codes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setBanner({ type: 'success', message: `Created promo code ${form.code.toUpperCase()}.` });
      }
      setShowModal(false);
      await loadPromos();
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Promo Code Manager</h1>
          <p className="text-sm text-slate-500">
            Create and manage discount codes enforced by MySQL CHECK constraints and order triggers (A4).
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Promo Code
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {banner.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{banner.message}</span>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Code</th>
              <th className="px-4 py-3 font-semibold">Discount</th>
              <th className="px-4 py-3 text-right font-semibold">Min Order</th>
              <th className="px-4 py-3 text-right font-semibold">Usage</th>
              <th className="px-4 py-3 font-semibold">Expires</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {promos.map((p) => {
              const expired = p.expiresAt && new Date(p.expiresAt) < new Date();
              return (
                <tr key={p.promoCodeId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-brand-700">{p.code}</div>
                    <div className="text-xs text-slate-500">{p.description}</div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {p.discountType === 'PERCENT' ? `${p.discountValue}%` : formatMoney(p.discountValue)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{formatMoney(p.minOrderAmount)}</td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {p.timesUsed} / {p.maxUses ?? '∞'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {p.expiresAt ? formatDateTime(p.expiresAt) : 'Never'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        !p.isActive
                          ? 'bg-slate-100 text-slate-500'
                          : expired
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {!p.isActive ? 'Inactive' : expired ? 'Expired' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openEdit(p)} className="btn-secondary px-2.5 py-1 text-xs">
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-lg space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? `Edit Promo (${editing.code})` : 'Create Promo Code'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Promo Code</label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="input-field uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Discount Type</label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                    className="input-field"
                  >
                    <option value="PERCENT">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount ($)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Value</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={form.discountType === 'PERCENT' ? '100' : undefined}
                    required
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Min Order ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Max Uses</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.maxUses}
                    onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Expires At (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="input-field"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                Promo code is active
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : editing ? 'Update Promo' : 'Create Promo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
