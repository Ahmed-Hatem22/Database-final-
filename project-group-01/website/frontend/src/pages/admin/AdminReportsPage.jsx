import React, { useEffect, useState, useCallback } from 'react';
import { DollarSign, ShoppingBag, Users, Trophy, Truck, Tag, Calendar } from 'lucide-react';
import { apiRequest, formatMoney, formatDateTime } from '../../api/client';

export default function AdminReportsPage() {
  const [reports, setReports] = useState(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const repRes = await apiRequest(`/admin/reports?${params.toString()}`);
      setReports(repRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Reports & Analytics</h1>
          <p className="text-sm text-slate-500">
            Sales, top customers, best sellers, pending supplier orders, and promo code usage (A5).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-slate-400" />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
            aria-label="From date"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
            aria-label="To date"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

      {loading || !reports ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <>
          {/* 1. Sales Summary Cards */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-400">
                Net Revenue
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatMoney(reports.salesSummary.netRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Gross: {formatMoney(reports.salesSummary.grossSales)}
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-400">
                Completed Orders
                <ShoppingBag className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{reports.salesSummary.totalOrders}</p>
              <p className="mt-1 text-xs text-slate-500">
                Avg Order: {formatMoney(reports.salesSummary.avgOrderValue)}
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-400">
                Promo Discounts Given
                <Tag className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatMoney(reports.salesSummary.totalDiscounts)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across active promo campaigns</p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-400">
                Pending Supplier Orders
                <Truck className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{reports.pendingSupplierOrders.length}</p>
              <p className="mt-1 text-xs text-slate-500">
                {reports.pendingSupplierOrders.reduce((s, p) => s + p.totalUnits, 0)} incoming units
              </p>
            </div>
          </section>

          {/* Daily Sales Breakdown */}
          <section className="card overflow-x-auto p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">1. Sales Breakdown by Date</h2>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                <tr>
                  <th className="pb-2 font-semibold">Date</th>
                  <th className="pb-2 text-right font-semibold">Orders</th>
                  <th className="pb-2 text-right font-semibold">Gross Sales</th>
                  <th className="pb-2 text-right font-semibold">Discounts</th>
                  <th className="pb-2 text-right font-semibold">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.salesByDay.map((row) => (
                  <tr key={row.orderDate}>
                    <td className="py-2.5 font-mono text-xs text-slate-700">{row.orderDate}</td>
                    <td className="py-2.5 text-right">{row.orderCount}</td>
                    <td className="py-2.5 text-right text-slate-600">{formatMoney(row.grossSales)}</td>
                    <td className="py-2.5 text-right text-amber-700">-{formatMoney(row.discounts)}</td>
                    <td className="py-2.5 text-right font-bold text-slate-900">{formatMoney(row.netRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 2. Top Customers */}
            <section className="card overflow-x-auto p-6">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="h-4 w-4 text-brand-600" />
                2. Top Customers
              </h2>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="pb-2 font-semibold">Customer</th>
                    <th className="pb-2 text-right font-semibold">Orders</th>
                    <th className="pb-2 text-right font-semibold">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.topCustomers.map((c) => (
                    <tr key={c.userId}>
                      <td className="py-2.5">
                        <div className="font-medium text-slate-900">{c.fullName}</div>
                        <div className="text-xs text-slate-400">{c.email}</div>
                      </td>
                      <td className="py-2.5 text-right text-slate-700">{c.orderCount}</td>
                      <td className="py-2.5 text-right font-bold text-emerald-700">{formatMoney(c.totalSpent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* 3. Best Sellers */}
            <section className="card overflow-x-auto p-6">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                3. Best Selling Products
              </h2>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="pb-2 font-semibold">Product</th>
                    <th className="pb-2 text-right font-semibold">Units Sold</th>
                    <th className="pb-2 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.bestSellers.map((b) => (
                    <tr key={b.productId}>
                      <td className="py-2.5">
                        <div className="font-medium text-slate-900">{b.name}</div>
                        <div className="text-xs text-slate-400">
                          {b.sku} · Stock: {b.stockQty}
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-brand-700">{b.unitsSold}</td>
                      <td className="py-2.5 text-right font-bold text-slate-900">
                        {formatMoney(b.revenueGenerated)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 4. Pending Supplier Orders */}
            <section className="card overflow-x-auto p-6">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Truck className="h-4 w-4 text-indigo-600" />
                4. Pending Supplier Orders
              </h2>
              {reports.pendingSupplierOrders.length === 0 ? (
                <p className="text-sm text-slate-500">All supplier restock orders have been received.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="pb-2 font-semibold">PO #</th>
                      <th className="pb-2 font-semibold">Supplier</th>
                      <th className="pb-2 text-right font-semibold">Units</th>
                      <th className="pb-2 text-right font-semibold">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.pendingSupplierOrders.map((po) => (
                      <tr key={po.supplierOrderId}>
                        <td className="py-2.5 font-mono text-xs font-bold">PO-{po.supplierOrderId}</td>
                        <td className="py-2.5">
                          <div className="font-medium text-slate-900">{po.supplierName}</div>
                          <div className="text-xs text-slate-400">{formatDateTime(po.orderedAt)}</div>
                        </td>
                        <td className="py-2.5 text-right">{po.totalUnits}</td>
                        <td className="py-2.5 text-right font-semibold text-slate-900">
                          {formatMoney(po.estimatedCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {/* 5. Promo Code Usage */}
            <section className="card overflow-x-auto p-6">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Tag className="h-4 w-4 text-emerald-600" />
                5. Promo Code Usage
              </h2>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="pb-2 font-semibold">Code</th>
                    <th className="pb-2 text-right font-semibold">Uses</th>
                    <th className="pb-2 text-right font-semibold">Discounts</th>
                    <th className="pb-2 text-right font-semibold">Attributed Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.promoCodeUsage.map((p) => (
                    <tr key={p.promoCodeId}>
                      <td className="py-2.5 font-mono font-bold text-brand-700">{p.code}</td>
                      <td className="py-2.5 text-right">
                        {p.timesUsed} / {p.maxUses ?? '∞'}
                      </td>
                      <td className="py-2.5 text-right text-amber-700">
                        {formatMoney(p.totalDiscountGranted)}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-900">
                        {formatMoney(p.revenueWithPromo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

        </>
      )}
    </div>
  );
}
