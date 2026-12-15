function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/**
 * Validate a promo code record against subtotal and current timestamp,
 * returning the calculated discount_amount and final total_amount.
 */
function evaluatePromoCode(promo, subtotal, now = new Date()) {
  if (!promo) {
    return { valid: false, reason: 'Promo code not found.' };
  }
  if (!promo.is_active) {
    return { valid: false, reason: 'Promo code is inactive.' };
  }
  if (promo.expires_at && new Date(promo.expires_at) < now) {
    return { valid: false, reason: 'Promo code has expired.' };
  }
  if (promo.max_uses !== null && promo.max_uses !== undefined && Number(promo.times_used) >= Number(promo.max_uses)) {
    return { valid: false, reason: 'Promo code usage limit reached.' };
  }

  const minOrder = Number(promo.min_order_amount || 0);
  const sub = roundCurrency(subtotal);
  if (sub < minOrder) {
    return {
      valid: false,
      reason: `Minimum order of $${minOrder.toFixed(2)} is required for ${promo.code}.`,
    };
  }

  let discount = 0;
  if (promo.discount_type === 'PERCENT') {
    discount = roundCurrency((sub * Number(promo.discount_value)) / 100);
  } else {
    discount = roundCurrency(Number(promo.discount_value));
  }

  // Discount may never exceed order subtotal (matches chk_orders_discount)
  discount = Math.min(discount, sub);
  const total = roundCurrency(sub - discount);

  return {
    valid: true,
    discountAmount: discount,
    totalAmount: total,
  };
}

function getStockStatus(stockQty, reorderLevel) {
  const qty = Number(stockQty);
  const threshold = Number(reorderLevel);
  if (qty <= 0) return 'OUT_OF_STOCK';
  if (qty <= threshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

module.exports = {
  roundCurrency,
  evaluatePromoCode,
  getStockStatus,
};
