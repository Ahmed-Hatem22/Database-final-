import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { PackageCheck, CheckCircle2, Receipt } from 'lucide-react';
import { apiRequest, formatMoney, formatDateTime } from '../api/client';

const STATUS_STYLE = {
  PAID: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  PROCESSING: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  SHIPPED: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  DELIVERED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  PENDING: 'bg-slate-100 text-slate-700 ring-slate-600/20',
};

export default function OrdersPage() {
  const location = useLocation();
  const newOrderId = location.state?.newOrderId;
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/orders')
      .then((res) => setOrders(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Order History</h1>
        <p className="text-sm text-slate-500">View past purchases, applied promo discounts, and payment receipts.</p>
      </div>

      {newOrderId && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Order #{newOrderId} was confirmed, paid, and stock was atomically reserved.</span>
        </div>
      )}

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="card h-48 animate-pulse bg-slate-100" />
      ) : orders.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 p-12 text-center">
          <PackageCheck className="h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-semibold text-slate-800">No orders yet</h2>
          <Link to="/" className="btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.orderId} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <div>
                    <span className="block text-xs uppercase text-slate-400">Order</span>
                    <span className="font-bold text-slate-900">#{order.orderId}</span>
                  </div>
                  <div>
                    <span className="block text-xs uppercase text-slate-400">Placed</span>
                    <span className="text-slate-700">{formatDateTime(order.createdAt)}</span>
                  </div>
                  <div>
                    <span className="block text-xs uppercase text-slate-400">Payment</span>
                    <span className="font-mono text-xs text-slate-600">
                      {order.paymentMethod} ({order.transactionRef})
                    </span>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                    STATUS_STYLE[order.status] || STATUS_STYLE.PENDING
                  }`}
                >
                  {order.status}
                </span>
              </div>

              <div className="p-6">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                      <th className="pb-2 font-semibold">Product</th>
                      <th className="pb-2 font-semibold">SKU</th>
                      <th className="pb-2 text-right font-semibold">Unit Price</th>
                      <th className="pb-2 text-right font-semibold">Qty</th>
                      <th className="pb-2 text-right font-semibold">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((item) => (
                      <tr key={item.orderItemId}>
                        <td className="py-2.5 font-medium text-slate-800">{item.productName}</td>
                        <td className="py-2.5 font-mono text-xs text-slate-500">{item.sku}</td>
                        <td className="py-2.5 text-right text-slate-600">{formatMoney(item.unitPrice)}</td>
                        <td className="py-2.5 text-right text-slate-600">{item.quantity}</td>
                        <td className="py-2.5 text-right font-semibold text-slate-900">
                          {formatMoney(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4 text-sm">
                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Ship to:</span> {order.shippingAddress}
                  </div>
                  <div className="space-y-1 text-right">
                    <div className="text-slate-600">Subtotal: {formatMoney(order.subtotalAmount)}</div>
                    {order.discountAmount > 0 && (
                      <div className="text-emerald-700">
                        Promo ({order.promoCode}): -{formatMoney(order.discountAmount)}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-1.5 text-base font-bold text-slate-900">
                      <Receipt className="h-4 w-4 text-brand-600" />
                      Total Paid: {formatMoney(order.totalAmount)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
