const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { roundCurrency, getStockStatus } = require('../utils/pricing');
const { requirePositiveInt, requireNonNegativeInt } = require('../utils/validators');

const router = express.Router();

async function ensureCustomerCartId(conn, customerId) {
  const [carts] = await conn.execute('SELECT cart_id FROM carts WHERE customer_id = ?', [customerId]);
  if (carts.length > 0) {
    return carts[0].cart_id;
  }
  const [created] = await conn.execute('INSERT INTO carts (customer_id) VALUES (?)', [customerId]);
  return created.insertId;
}

async function fetchCartPayload(db, customerId) {
  const cartId = await ensureCustomerCartId(db, customerId);
  const [items] = await db.execute(
    `SELECT ci.product_id, ci.quantity, ci.added_at,
            p.sku, p.name, p.unit_price, p.stock_qty, p.reorder_level, p.image_url, p.is_active,
            c.name AS category_name
     FROM cart_items ci
     INNER JOIN products p ON p.product_id = ci.product_id
     INNER JOIN categories c ON c.category_id = p.category_id
     WHERE ci.cart_id = ?
     ORDER BY ci.added_at DESC`,
    [cartId]
  );

  let subtotal = 0;
  let totalItems = 0;
  const formatted = items.map((item) => {
    const unitPrice = Number(item.unit_price);
    const lineTotal = roundCurrency(unitPrice * Number(item.quantity));
    subtotal = roundCurrency(subtotal + lineTotal);
    totalItems += Number(item.quantity);
    return {
      productId: item.product_id,
      sku: item.sku,
      name: item.name,
      categoryName: item.category_name,
      unitPrice,
      quantity: Number(item.quantity),
      lineTotal,
      stockQty: Number(item.stock_qty),
      availability: getStockStatus(item.stock_qty, item.reorder_level),
      imageUrl: item.image_url,
      isActive: Boolean(item.is_active),
    };
  });

  return {
    cartId,
    items: formatted,
    totalItems,
    subtotalAmount: subtotal,
  };
}

// C3: View shopping cart
router.get('/', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const payload = await fetchCartPayload(pool, req.user.userId);
    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

// C3: Add product to cart (increments existing quantity)
router.post('/items', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.body.productId, 'Product ID');
    const quantity = requirePositiveInt(req.body.quantity ?? 1, 'Quantity');

    const payload = await withTransaction(async (conn) => {
      const [products] = await conn.execute(
        'SELECT product_id, name, stock_qty, is_active FROM products WHERE product_id = ?',
        [productId]
      );
      if (products.length === 0 || !products[0].is_active) {
        throw new AppError('Product is not available.', 404, 'PRODUCT_UNAVAILABLE');
      }

      const cartId = await ensureCustomerCartId(conn, req.user.userId);
      const [existing] = await conn.execute(
        'SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ?',
        [cartId, productId]
      );

      const newQty = (existing.length > 0 ? Number(existing[0].quantity) : 0) + quantity;
      if (newQty > Number(products[0].stock_qty)) {
        throw new AppError(
          `Only ${products[0].stock_qty} unit(s) of "${products[0].name}" currently in stock.`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      if (existing.length > 0) {
        await conn.execute(
          'UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?',
          [newQty, cartId, productId]
        );
      } else {
        await conn.execute(
          'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
          [cartId, productId, newQty]
        );
      }

      return fetchCartPayload(conn, req.user.userId);
    });

    return res.status(201).json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

// C3: Update cart item quantity (0 removes item)
router.put('/items/:productId', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.params.productId, 'Product ID');
    const quantity = requireNonNegativeInt(req.body.quantity, 'Quantity');

    const payload = await withTransaction(async (conn) => {
      const cartId = await ensureCustomerCartId(conn, req.user.userId);

      if (quantity === 0) {
        await conn.execute('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [cartId, productId]);
        return fetchCartPayload(conn, req.user.userId);
      }

      const [products] = await conn.execute(
        'SELECT name, stock_qty, is_active FROM products WHERE product_id = ?',
        [productId]
      );
      if (products.length === 0 || !products[0].is_active) {
        throw new AppError('Product is not available.', 404, 'PRODUCT_UNAVAILABLE');
      }
      if (quantity > Number(products[0].stock_qty)) {
        throw new AppError(
          `Only ${products[0].stock_qty} unit(s) of "${products[0].name}" currently in stock.`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      const [resUpdate] = await conn.execute(
        'UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?',
        [quantity, cartId, productId]
      );
      if (resUpdate.affectedRows === 0) {
        await conn.execute(
          'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
          [cartId, productId, quantity]
        );
      }

      return fetchCartPayload(conn, req.user.userId);
    });

    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

// C3: Remove item from cart
router.delete('/items/:productId', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const productId = requirePositiveInt(req.params.productId, 'Product ID');
    const cartId = await ensureCustomerCartId(pool, req.user.userId);
    await pool.execute('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [cartId, productId]);
    const payload = await fetchCartPayload(pool, req.user.userId);
    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

// C3: Clear entire cart
router.delete('/', authenticate, requireRole('CUSTOMER'), async (req, res, next) => {
  try {
    const cartId = await ensureCustomerCartId(pool, req.user.userId);
    await pool.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    const payload = await fetchCartPayload(pool, req.user.userId);
    return res.json({ success: true, data: payload });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
