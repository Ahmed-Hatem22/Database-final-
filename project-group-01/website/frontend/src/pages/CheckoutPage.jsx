import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CreditCard, Tag, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function CheckoutPage() {
  const { user, cart, refreshCart } = useAuth();
  const navigate = useNavigate();

  const [shippingAddress, setShippingAddress] = useState(user?.shippingAddress || '');
  const [paymentMethod, setPaymentMethod] = useState('CREDIT_CARD');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleApplyPromo() {
    setPromoError('');
    setAppliedPromo(null);
    if (!promoInput.trim()) return;
    try {
      const res = await apiRequest('/orders/preview-promo', {
        method: 'POST',
        body: JSON.stringify({ code: promoInput.trim() }),
      });
      setAppliedPromo(res.data);
    } catch (err) {
      setPromoError(err.message);
    }
  }

  async function handleCheckout(e) {
    e.preventDefault();
    setCheckoutError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress,
          paymentMethod,
          promoCode: appliedPromo ? appliedPromo.code : promoInput.trim() || null,
        }),
      });
      await refreshCart();
      navigate('/orders', { state: { newOrderId: res.data.orderId } });
    } catch (err) {
      setCheckoutError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.items.length === 0) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="text-sm text-slate-500">Add products before proceeding to checkout.</p>
        <Link to="/" className="btn-primary">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const discountAmount = appliedPromo ? appliedPromo.discountAmount : 0;
  const finalTotal = appliedPromo ? appliedPromo.totalAmount : cart.subtotalAmount;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Atomic Checkout</h1>
        <p className="text-sm text-slate-500">
          Executed inside a MySQL ACID transaction with row locks, trigger stock deduction, and payment capture.
        </p>
      </div>

      {checkoutError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{checkoutError}</span>
        </div>
      )}

      <form onSubmit={handleCheckout} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card space-y-4 p-6">
            <h2 className="text-base font-bold text-slate-900">1. Shipping Details</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Delivery Address
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Street, District, City"
                className="input-field"
              />
            </div>
          </div>

          <div className="card space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CreditCard className="h-4 w-4 text-brand-600" />
              2. Payment Method
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { id: 'CREDIT_CARD', label: 'Credit Card' },
                { id: 'DEBIT_CARD', label: 'Debit Card' },
                { id: 'WALLET', label: 'Digital Wallet' },
                { id: 'CASH_ON_DELIVERY', label: 'Cash on Delivery' },
              ].map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-medium transition ${
                    paymentMethod === m.id
                      ? 'border-brand-600 bg-brand-50 text-brand-800'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={m.id}
                    checked={paymentMethod === m.id}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  {m.label}
                </label>
              ))}
            </div>
          </div>

          <div className="card space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Tag className="h-4 w-4 text-brand-600" />
              3. Promo Code (Optional)
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value.toUpperCase());
                  setAppliedPromo(null);
                  setPromoError('');
                }}
                placeholder="Try VOLT10 or SAVE25"
                className="input-field uppercase"
              />
              <button type="button" onClick={handleApplyPromo} className="btn-secondary shrink-0">
                Apply Code
              </button>
            </div>
            {promoError && <p className="text-xs font-medium text-rose-600">{promoError}</p>}
            {appliedPromo && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {appliedPromo.code} applied: {appliedPromo.description} (-{formatMoney(appliedPromo.discountAmount)})
              </p>
            )}
          </div>
        </div>

        <div className="card h-fit space-y-4 p-6">
          <h2 className="text-lg font-bold text-slate-900">Order Review</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {cart.items.map((item) => (
              <li key={item.productId} className="flex justify-between py-2">
                <span className="text-slate-700">
                  {item.name} <span className="text-slate-400">× {item.quantity}</span>
                </span>
                <span className="font-medium text-slate-900">{formatMoney(item.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatMoney(cart.subtotalAmount)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span>-{formatMoney(discountAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total Due</span>
              <span>{formatMoney(finalTotal)}</span>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Processing Transaction...' : `Pay ${formatMoney(finalTotal)} & Place Order`}
          </button>
        </div>
      </form>
    </div>
  );
}
