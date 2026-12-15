import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, AlertCircle, PackagePlus } from 'lucide-react';
import { apiRequest, formatMoney, formatDateTime } from '../../api/client';

export default function AdminSupplierOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [banner, setBanner] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadOrders = useCallback(async () => {
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await apiRequest(`/admin/supplier-orders${qs}`);
      setOrders(res.data);
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleConfirmArrival(orderId) {
    setBusyId(orderId);
    setBanner(null);
    try {
      const res = await apiRequest(`/admin/supplier-orders/${orderId}/confirm`, { method: 'PATCH' });
      setBanner({ type: 'success', message: res.message });
      await loadOrders();
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(orderId) {
    setBusyId(orderId);
    setBanner(null);
    try {
      const res = await apiRequest(`/admin/supplier-orders/${orderId}/cancel`, { method: 'PATCH' });
      setBanner({ type: 'success', message: res.message });
      await loadOrders();
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Supplier Purchase Orders</h1>
          <p className="text-sm text-slate-500">
            Confirming arrival runs an atomic update that triggers automatic product stock replenishment (A3).
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Arrival</option>
          <option value="RECEIVED">Received</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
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

      {orders.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">No supplier orders found.</div>
      ) : (
        <div className="space-y-4">
          {orders.map((po) => (
            <div key={po.supplierOrderId} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <div>
                    <span className="block text-xs uppercase text-slate-400">PO #</span>
                    <span className="font-bold text-slate-900">PO-{po.supplierOrderId}</span>
                  </div>
                  <div>
                    <span className="block text-xs uppercase text-slate-400">Supplier</span>
                    <span className="font-semibold text-slate-800">{po.supplierName}</span>
                  </div>
                  <div>
                    <span className="block text-xs uppercase text-slate-400">Ordered</span>
                    <span className="text-slate-600">{formatDateTime(po.orderedAt)}</span>
                  </div>
                  {po.receivedAt && (
                    <div>
                      <span className="block text-xs uppercase text-slate-400">Received</span>
                      <span className="text-emerald-700">{formatDateTime(po.receivedAt)}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      po.status === 'PENDING'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/20'
                        : po.status === 'RECEIVED'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                        : 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20'
                    }`}
                  >
                    {po.status}
                  </span>

                  {po.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === po.supplierOrderId}
                        onClick={() => handleConfirmArrival(po.supplierOrderId)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        Confirm Arrival
                      </button>
                      <button
                        type="button"
                        disabled={busyId === po.supplierOrderId}
                        onClick={() => handleCancel(po.supplierOrderId)}
                        className="btn-secondary px-3 py-1.5 text-xs text-rose-600"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="p-6">
                {po.notes && <p className="mb-3 text-xs italic text-slate-500">Notes: {po.notes}</p>}
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                      <th className="pb-2 font-semibold">SKU</th>
                      <th className="pb-2 font-semibold">Product</th>
                      <th className="pb-2 text-right font-semibold">Current Stock</th>
                      <th className="pb-2 text-right font-semibold">Ordered Qty</th>
                      <th className="pb-2 text-right font-semibold">Unit Cost</th>
                      <th className="pb-2 text-right font-semibold">Line Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {po.items.map((item) => (
                      <tr key={item.supplierOrderItemId}>
                        <td className="py-2 font-mono text-xs text-slate-500">{item.sku}</td>
                        <td className="py-2 font-medium text-slate-800">{item.productName}</td>
                        <td className="py-2 text-right text-slate-600">{item.currentStock}</td>
                        <td className="py-2 text-right font-semibold text-brand-700">+{item.quantity}</td>
                        <td className="py-2 text-right text-slate-600">{formatMoney(item.unitCost)}</td>
                        <td className="py-2 text-right font-semibold text-slate-900">{formatMoney(item.lineCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 flex justify-end border-t border-slate-100 pt-3 text-sm font-bold text-slate-900">
                  Total PO Cost: {formatMoney(po.totalCost)} ({po.totalUnits} units)
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
