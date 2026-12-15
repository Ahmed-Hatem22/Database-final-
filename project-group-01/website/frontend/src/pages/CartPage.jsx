import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, AlertCircle } from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AvailabilityBadge from '../components/AvailabilityBadge';

export default function CartPage() {
  const { cart, setCart } = useAuth();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function updateQuantity(productId, quantity) {
    setError('');
    setBusyId(productId);
    try {
      const res = await apiRequest(`/cart/items/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      });
      setCart(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function removeItem(productId) {
    setError('');
    setBusyId(productId);
    try {
      const res = await apiRequest(`/cart/items/${productId}`, { method: 'DELETE' });
      setCart(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function clearCart() {
    setError('');
    try {
      const res = await apiRequest('/cart', { method: 'DELETE' });
      setCart(res.data);
    } catch (err) {
      setError(err.message);
    }
  }

  const hasStockConflict = cart.items.some((item) => item.quantity > item.stockQty || !item.isActive);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shopping Cart</h1>
          <p className="text-sm text-slate-500">Persisted in MySQL cart_items with live stock validation.</p>
        </div>
        {cart.items.length > 0 && (
          <button type="button" onClick={clearCart} className="btn-secondary text-xs text-rose-600">
            Clear Cart
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 p-12 text-center">
          <ShoppingBag className="h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-semibold text-slate-800">Your cart is empty</h2>
          <p className="text-sm text-slate-500">Browse our catalog to add keyboards, monitors, or accessories.</p>
          <Link to="/" className="btn-primary mt-2">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {cart.items.map((item) => (
              <div key={item.productId} className="card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <img
                    src={item.imageUrl || 'https://via.placeholder.com/80'}
                    alt={item.name}
                    className="h-20 w-20 rounded-lg bg-slate-100 object-cover"
                  />
                  <div className="space-y-1">
                    <h3 className="font-semibold text-slate-900">{item.name}</h3>
                    <p className="text-xs text-slate-500">
                      {item.categoryName} · {formatMoney(item.unitPrice)} each
                    </p>
                    <AvailabilityBadge availability={item.availability} stockQty={item.stockQty} />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="flex items-center rounded-lg border border-slate-300 bg-white">
                    <button
                      type="button"
                      disabled={busyId === item.productId}
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="p-2 text-slate-600 hover:bg-slate-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2.25rem] text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={busyId === item.productId || item.quantity >= item.stockQty}
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      className="p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="min-w-[5rem] text-right font-bold text-slate-900">
                    {formatMoney(item.lineTotal)}
                  </span>

                  <button
                    type="button"
                    disabled={busyId === item.productId}
                    onClick={() => removeItem(item.productId)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="card h-fit space-y-4 p-6">
            <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>
            <div className="space-y-2 border-b border-slate-200 pb-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Items ({cart.totalItems})</span>
                <span>{formatMoney(cart.subtotalAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span className="font-medium text-emerald-600">Free</span>
              </div>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900">
              <span>Estimated Subtotal</span>
              <span>{formatMoney(cart.subtotalAmount)}</span>
            </div>

            {hasStockConflict && (
              <p className="text-xs font-medium text-rose-600">
                Please adjust quantities for items exceeding available stock.
              </p>
            )}

            <button
              type="button"
              disabled={hasStockConflict}
              onClick={() => navigate('/checkout')}
              className="btn-primary w-full py-2.5"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
