const crypto = require('crypto');
const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { roundCurrency, evaluatePromoCode } = require('../utils/pricing');
const { requireNonEmptyString, requirePositiveInt } = require('../utils/validators');

const router = express.Router();

const ALLOWED_PAYMENT_METHODS = ['CREDIT_CARD', 'DEBIT_CARD', 'WALLET', 'CASH_ON_DELIVERY'];

async function hydrateOrders(db, orderRows) {
  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.order_id);
  const placeholders = orderIds.map(() => '?').join(', ');

  const [itemRows] = await db.execute(
    `SELECT oi.order_item_id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price,
            p.name AS product_name, p.sku, p.image_url
     FROM order_items oi
     INNER JOIN products p ON p.product_id = oi.product_id
     WHERE oi.order_id IN (${placeholders})
     ORDER BY oi.order_item_id ASC`,
    orderIds
  );

  const itemsByOrder = new Map();
  for (const item of itemRows) {
    if (!itemsByOrder.has(item.order_id)) {
      itemsByOrder.set(item.order_id, []);
    }
    itemsByOrder.get(item.order_id).push({
      orderItemId: item.order_item_id,
      productId: item.product_id,
      sku: item.sku,
      productName: item.product_name,
      imageUrl: item.image_url,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      lineTotal: roundCurrency(Number(item.quantity) * Number(item.unit_price)),
    });
  }

  return orderRows.map((o) => ({
    orderId: o.order_id,
    customerId: o.customer_id,
    customerName: o.customer_name || null,
    customerEmail: o.customer_email || null,
    status: o.status,
    subtotalAmount: Number(o.subtotal_amount),
    discountAmount: Number(o.discount_amount),
    totalAmount: Number(o.total_amount),
    promoCode: o.promo_code || null,
    shippingAddress: o.shipping_address,
    paymentMethod: o.payment_method || null,
    paymentStatus: o.payment_status || null,
    transactionRef: o.transaction_ref || null,
    paidAt: o.paid_at || null,
    createdAt: o.created_at,
    items: itemsByOrder.get(o.order_id) || [],
  }));
}

// C4: Preview promo code discount against current cart
router.post('/preview-promo', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const code = requireNonEmptyString(req.body.code, 'Promo code', 2).toUpperCase();

    const [cartRows] = await pool.execute(
      `SELECT COALESCE(SUM(ci.quantity * p.unit_price), 0) AS subtotal
       FROM carts c
       LEFT JOIN cart_items ci ON ci.cart_id = c.cart_id
       LEFT JOIN products p ON p.product_id = ci.product_id
       WHERE c.customer_id = ?`,
      [req.user.userId]
    );

    const subtotal = roundCurrency(cartRows[0]?.subtotal || 0);
    if (subtotal <= 0) {
      throw new AppError('Your cart is empty.', 400, 'EMPTY_CART');
    }

    const [promoRows] = await pool.execute('SELECT * FROM promo_codes WHERE code = ?', [code]);
    const promo = promoRows[0];
    const check = evaluatePromoCode(promo, subtotal);
    if (!check.valid) {
      throw new AppError(check.reason, 400, 'INVALID_PROMO');
    }

    return res.json({
      success: true,
      data: {
        code: promo.code,
        description: promo.description,
        discountType: promo.discount_type,
        discountValue: Number(promo.discount_value),
        subtotalAmount: subtotal,
        discountAmount: check.discountAmount,
        totalAmount: check.totalAmount,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// C4: Transactional Checkout (ACID: Lock rows -> Validate stock & promo -> Insert Order, Items, Payment -> Clear Cart)
router.post('/checkout', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const shippingAddress = requireNonEmptyString(req.body.shippingAddress, 'Shipping address', 5);
    const paymentMethod = String(req.body.paymentMethod || 'CREDIT_CARD').toUpperCase();
    const promoCodeInput = req.body.promoCode ? String(req.body.promoCode).trim().toUpperCase() : null;

    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      throw new AppError('Unsupported payment method.', 400, 'INVALID_PAYMENT_METHOD');
    }

    const createdOrder = await withTransaction(async (conn) => {
      // 1. Lock customer cart
      const [carts] = await conn.execute(
        'SELECT cart_id FROM carts WHERE customer_id = ? FOR UPDATE',
        [req.user.userId]
      );
      if (carts.length === 0) {
        throw new AppError('Your cart is empty.', 400, 'EMPTY_CART');
      }
      const cartId = carts[0].cart_id;

      // 2. Fetch cart items and lock referenced product rows in deterministic order to avoid deadlocks
      const [cartItems] = await conn.execute(
        `SELECT ci.product_id, ci.quantity, p.name, p.unit_price, p.stock_qty, p.is_active
         FROM cart_items ci
         INNER JOIN products p ON p.product_id = ci.product_id
         WHERE ci.cart_id = ?
         ORDER BY ci.product_id ASC
         FOR UPDATE`,
        [cartId]
      );

      if (cartItems.length === 0) {
        throw new AppError('Cannot checkout with an empty cart.', 400, 'EMPTY_CART');
      }

      let subtotal = 0;
      for (const item of cartItems) {
        if (!item.is_active) {
          throw new AppError(`"${item.name}" is no longer available.`, 400, 'PRODUCT_INACTIVE');
        }
        if (Number(item.stock_qty) < Number(item.quantity)) {
          throw new AppError(
            `Insufficient stock for "${item.name}". Available: ${item.stock_qty}, requested: ${item.quantity}.`,
            400,
            'INSUFFICIENT_STOCK'
          );
        }
        subtotal = roundCurrency(subtotal + Number(item.unit_price) * Number(item.quantity));
      }

      // 3. Validate & lock promo code if provided
      let promoCodeId = null;
      let discountAmount = 0;
      if (promoCodeInput) {
        const [promoRows] = await conn.execute(
          'SELECT * FROM promo_codes WHERE code = ? FOR UPDATE',
          [promoCodeInput]
        );
        const promo = promoRows[0];
        const evaluation = evaluatePromoCode(promo, subtotal);
        if (!evaluation.valid) {
          throw new AppError(evaluation.reason, 400, 'INVALID_PROMO');
        }
        promoCodeId = promo.promo_code_id;
        discountAmount = evaluation.discountAmount;
      }

      const totalAmount = roundCurrency(subtotal - discountAmount);

      // 4. Insert Order (triggers trg_orders_before_insert & trg_orders_after_insert)
      const [orderResult] = await conn.execute(
        `INSERT INTO orders (customer_id, promo_code_id, status, subtotal_amount, discount_amount, shipping_address)
         VALUES (?, ?, 'PAID', ?, ?, ?)`,
        [req.user.userId, promoCodeId, subtotal, discountAmount, shippingAddress]
      );
      const orderId = orderResult.insertId;

      // 5. Insert Order Items (triggers trg_order_items_before_insert & trg_order_items_after_insert deduct stock)
      for (const item of cartItems) {
        await conn.execute(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
           VALUES (?, ?, ?, ?)`,
          [orderId, item.product_id, item.quantity, item.unit_price]
        );
      }

      // 6. Insert Payment record (triggers trg_payments_before_insert verifying amount = total_amount)
      const txRef = `TXN-VC-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      await conn.execute(
        `INSERT INTO payments (order_id, payment_method, amount, payment_status, transaction_ref)
         VALUES (?, ?, ?, 'COMPLETED', ?)`,
        [orderId, paymentMethod, totalAmount, txRef]
      );

      // 7. Clear customer's cart items
      await conn.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);

      const [orderRows] = await conn.execute(
        `SELECT o.*, pc.code AS promo_code,
                pay.payment_method, pay.payment_status, pay.transaction_ref, pay.paid_at
         FROM orders o
         LEFT JOIN promo_codes pc ON pc.promo_code_id = o.promo_code_id
         LEFT JOIN payments pay ON pay.order_id = o.order_id
         WHERE o.order_id = ?`,
        [orderId]
      );
      const hydrated = await hydrateOrders(conn, orderRows);
      return hydrated[0];
    });

    return res.status(201).json({
      success: true,
      message: 'Order placed and paid successfully.',
      data: createdOrder,
    });
  } catch (err) {
    return next(err);
  }
});

// C5: Customer views their past orders
router.get('/', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const [orderRows] = await pool.execute(
      `SELECT o.*, pc.code AS promo_code,
              pay.payment_method, pay.payment_status, pay.transaction_ref, pay.paid_at
       FROM orders o
       LEFT JOIN promo_codes pc ON pc.promo_code_id = o.promo_code_id
       LEFT JOIN payments pay ON pay.order_id = o.order_id
       WHERE o.customer_id = ?
       ORDER BY o.created_at DESC, o.order_id DESC`,
      [req.user.userId]
    );
    const hydrated = await hydrateOrders(pool, orderRows);
    return res.json({ success: true, data: hydrated });
  } catch (err) {
    return next(err);
  }
});

// C5 / Admin: Get single order details
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const orderId = requirePositiveInt(req.params.id, 'Order ID');
    const [orderRows] = await pool.execute(
      `SELECT o.*, pc.code AS promo_code,
              u.full_name AS customer_name, u.email AS customer_email,
              pay.payment_method, pay.payment_status, pay.transaction_ref, pay.paid_at
       FROM orders o
       INNER JOIN users u ON u.user_id = o.customer_id
       LEFT JOIN promo_codes pc ON pc.promo_code_id = o.promo_code_id
       LEFT JOIN payments pay ON pay.order_id = o.order_id
       WHERE o.order_id = ?`,
      [orderId]
    );

    if (orderRows.length === 0) {
      throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    if (req.user.role !== 'ADMIN' && orderRows[0].customer_id !== req.user.userId) {
      throw new AppError('You do not have access to this order.', 403, 'FORBIDDEN');
    }

    const hydrated = await hydrateOrders(pool, orderRows);
    return res.json({ success: true, data: hydrated[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.hydrateOrders = hydrateOrders;
