import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShoppingCart, SlidersHorizontal, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AvailabilityBadge from '../components/AvailabilityBadge';

export default function StorefrontPage() {
  const { user, setCart } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [availability, setAvailability] = useState('ALL');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [addingId, setAddingId] = useState(null);

  useEffect(() => {
    apiRequest('/products/meta')
      .then((res) => setCategories(res.data.categories))
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (availability !== 'ALL') params.set('availability', availability);
      params.set('sort', sort);
      const res = await apiRequest(`/products?${params.toString()}`);
      setProducts(res.data);
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [q, categoryId, availability, sort]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  async function handleAddToCart(product) {
    setToast(null);
    setAddingId(product.productId);
    try {
      const res = await apiRequest('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId: product.productId, quantity: 1 }),
      });
      setCart(res.data);
      setToast({ type: 'success', message: `Added "${product.name}" to your cart.` });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-brand-900 to-brand-700 p-6 text-white shadow-md sm:p-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-100">
            VoltCraft Hardware & Peripherals
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Precision Gear for Builders & Creators
          </h1>
          <p className="text-sm text-slate-200">
            Live inventory backed by MySQL 8.0 ACID transactions, stock triggers, and promo code validation.
          </p>
        </div>
      </section>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            <span>{toast.message}</span>
          </div>
          {toast.type === 'success' && (
            <Link to="/cart" className="font-semibold underline">
              View Cart
            </Link>
          )}
        </div>
      )}

      {/* Search & Filter Bar (C2) */}
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, SKU, or keyword..."
            className="input-field pl-9"
          />
        </div>

        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-field">
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.categoryId} value={cat.categoryId}>
              {cat.name}
            </option>
          ))}
        </select>

        <select value={availability} onChange={(e) => setAvailability(e.target.value)} className="input-field">
          <option value="ALL">All Availability</option>
          <option value="IN_STOCK">In Stock Only</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="input-field">
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="card h-80 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">
          No products match your search criteria.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const outOfStock = product.stockQty <= 0;
            return (
              <article key={product.productId} className="card flex flex-col overflow-hidden transition hover:shadow-md">
                <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      No Image
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-md bg-slate-900/75 px-2 py-0.5 text-xs font-medium text-white">
                    {product.categoryName}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-slate-900">{product.name}</h2>
                      <span className="shrink-0 text-base font-bold text-brand-700">
                        {formatMoney(product.unitPrice)}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-400">SKU: {product.sku}</p>
                    <p className="line-clamp-2 text-sm text-slate-600">{product.description}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <AvailabilityBadge availability={product.availability} stockQty={product.stockQty} />

                    {user?.role === 'CUSTOMER' ? (
                      <button
                        type="button"
                        disabled={outOfStock || addingId === product.productId}
                        onClick={() => handleAddToCart(product)}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        {addingId === product.productId ? 'Adding...' : 'Add to Cart'}
                      </button>
                    ) : !user ? (
                      <Link to="/login" className="btn-secondary px-3 py-1.5 text-xs">
                        Sign in to Buy
                      </Link>
                    ) : (
                      <Link to="/admin/products" className="text-xs font-semibold text-brand-600 hover:underline">
                        Manage in Admin
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
