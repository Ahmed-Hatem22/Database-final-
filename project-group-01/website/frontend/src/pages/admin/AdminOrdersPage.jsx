import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { apiRequest, formatDateTime, formatMoney } from '../../api/client';

const ORDER_STATUSES = ['PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/admin/orders');
      setOrders(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function updateOrderStatus(orderId, status) {
    setUpdatingOrderId(orderId);
    setError('');
    setMessage('');
    try {
      const res = await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage(res.message);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ClipboardList className="h-6 w-6 text-brand-600" />
          Customer Orders
        </h1>
        <p className="text-sm text-slate-500">
          Review every customer order and update fulfillment status.
        </p>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="card h-48 animate-pulse bg-slate-100" />
      ) : orders.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">There are no customer orders yet.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Items & Shipping</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.orderId} className="align-top">
                  <td className="px-4 py-4">
                    <div className="font-bold text-slate-900">#{order.orderId}</div>
                    <div className="mt-1 whitespace-nowrap text-xs text-slate-500">
                      {formatDateTime(order.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="font-medium text-slate-800">{order.customerName || 'Unknown customer'}</div>
                    <div className="mt-1 text-xs text-slate-500">{order.customerEmail}</div>
                  </td>
                  <td className="max-w-sm px-4 py-4">
                    <ul className="space-y-1">
                      {order.items.map((item) => (
                        <li key={item.orderItemId} className="text-slate-700">
                          {item.productName} <span className="text-slate-500">× {item.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-slate-500">{order.shippingAddress}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-bold text-slate-900">
                    {formatMoney(order.totalAmount)}
                  </td>
                  <td className="px-4 py-4">
                    <div className="text-slate-700">{order.paymentMethod || '—'}</div>
                    <div className="mt-1 text-xs text-slate-500">{order.paymentStatus || '—'}</div>
                  </td>
                  <td className="px-4 py-4">
                    <select
                      value={order.status}
                      disabled={order.status === 'CANCELLED' || updatingOrderId === order.orderId}
                      onChange={(e) => updateOrderStatus(order.orderId, e.target.value)}
                      className="input-field w-auto py-1 text-xs"
                      aria-label={`Status for order ${order.orderId}`}
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    {updatingOrderId === order.orderId && (
                      <p className="mt-1 text-xs text-slate-500">Updating...</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
