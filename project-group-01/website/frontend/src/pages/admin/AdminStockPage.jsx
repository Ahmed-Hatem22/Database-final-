import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, Truck, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { apiRequest, formatMoney } from '../../api/client';
import AvailabilityBadge from '../../components/AvailabilityBadge';

export default function AdminStockPage() {
  const [items, setItems] = useState([]);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [reorderModal, setReorderModal] = useState(null);
  const [quantity, setQuantity] = useState('15');
  const [unitCost, setUnitCost] = useState('');
  const [notes, setNotes] = useState('');
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingStockId, setEditingStockId] = useState(null);
  const [stockQty, setStockQty] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  const loadStock = useCallback(async () => {
    try {
      const res = await apiRequest(`/admin/stock?lowStockOnly=${lowStockOnly}`);
      setItems(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    }
  }, [lowStockOnly]);

  useEffect(() => {
    loadStock();
  }, [loadStock]);

  function openReorder(product) {
    setReorderModal(product);
    setQuantity(String(Math.max(10, product.reorderLevel * 2 - product.stockQty)));
    setUnitCost((product.unitPrice * 0.65).toFixed(2));
    setNotes(`Restock for low-stock item ${product.sku}`);
  }

  async function submitReorder(e) {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiRequest('/admin/supplier-orders', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: reorderModal.supplierId,
          notes,
          items: [
            {
              productId: reorderModal.productId,
              quantity: Number(quantity),
              unitCost: Number(unitCost),
            },
          ],
        }),
      });
      setReorderModal(null);
      setBanner({ type: 'success', message: res.message });
      await loadStock();
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  function startEditingStock(item) {
    setEditingStockId(item.productId);
    setStockQty(String(item.stockQty));
  }

  async function saveStockQuantity(e, productId) {
    e.preventDefault();
    setSavingStock(true);
    setBanner(null);
    try {
      const res = await apiRequest(`/admin/stock/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ stockQty: Number(stockQty) }),
      });
      setEditingStockId(null);
      setBanner({ type: 'success', message: res.message });
      await loadStock();
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setSavingStock(false);
    }
  }

  const lowCount = items.filter((i) => i.stockQty <= i.reorderLevel).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Stock Monitoring & Reordering</h1>
          <p className="text-sm text-slate-500">
            Track live inventory thresholds and place supplier restock orders when stock runs low (A2).
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
          />
          Show Low / Out-of-Stock Only ({lowCount})
        </label>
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
              <th className="px-4 py-3 font-semibold">Product</th>
              <th className="px-4 py-3 font-semibold">Supplier</th>
              <th className="px-4 py-3 text-right font-semibold">Stock Qty</th>
              <th className="px-4 py-3 text-right font-semibold">Reorder Level</th>
              <th className="px-4 py-3 text-right font-semibold">Pending Incoming</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const isLow = item.stockQty <= item.reorderLevel;
              return (
                <tr key={item.productId} className={isLow ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{item.name}</div>
                    <div className="font-mono text-xs text-slate-400">{item.sku}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{item.supplierName}</div>
                    <div className="text-xs text-slate-400">{item.supplierEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    {editingStockId === item.productId ? (
                      <form
                        onSubmit={(e) => saveStockQuantity(e, item.productId)}
                        className="flex items-center justify-end gap-2"
                      >
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          aria-label={`Stock quantity for ${item.name}`}
                          value={stockQty}
                          onChange={(e) => setStockQty(e.target.value)}
                          className="input-field w-24 py-1 text-right"
                        />
                        <button type="submit" disabled={savingStock} className="btn-primary px-2 py-1 text-xs">
                          {savingStock ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          disabled={savingStock}
                          onClick={() => setEditingStockId(null)}
                          className="btn-secondary px-2 py-1 text-xs"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center justify-end gap-3">
                        <span>{item.stockQty}</span>
                        <button
                          type="button"
                          onClick={() => startEditingStock(item)}
                          className="btn-secondary px-2 py-1 text-xs"
                          aria-label={`Edit stock for ${item.name}`}
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{item.reorderLevel}</td>
                  <td className="px-4 py-3 text-right font-medium text-brand-700">
                    {item.pendingRestockQty > 0 ? `+${item.pendingRestockQty} incoming` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <AvailabilityBadge availability={item.availability} stockQty={item.stockQty} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openReorder(item)}
                      className={isLow ? 'btn-primary px-3 py-1 text-xs' : 'btn-secondary px-3 py-1 text-xs'}
                    >
                      {isLow && <AlertTriangle className="h-3.5 w-3.5" />}
                      <Truck className="h-3.5 w-3.5" />
                      Reorder
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {reorderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-md space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Reorder from Supplier</h2>
              <button type="button" onClick={() => setReorderModal(null)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{reorderModal.name}</p>
              <p className="text-xs text-slate-500">
                Supplier: {reorderModal.supplierName} · Current Stock: {reorderModal.stockQty}
              </p>
            </div>

            <form onSubmit={submitReorder} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Order Qty</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Unit Cost ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Purchase Order Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                <span className="text-slate-500">Estimated PO Cost:</span>
                <span className="font-bold text-slate-900">{formatMoney(Number(quantity) * Number(unitCost))}</span>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReorderModal(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Submitting...' : 'Place Supplier Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
