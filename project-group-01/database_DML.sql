-- ============================================================================
-- VoltCraft Electronics - Seed Data (DML)
-- Demonstrates every Admin (A1-A5) and Customer (C1-C5) feature
-- Default Demo Passwords:
--   Admins:    Admin@123
--   Customers: Customer@123
-- ============================================================================

USE ecommerce_order_system;

-- ----------------------------------------------------------------------------
-- 1. USERS (2 Admins, 5 Customers)
-- ----------------------------------------------------------------------------
INSERT INTO users (user_id, full_name, email, password_hash, role, phone, shipping_address) VALUES
(1, 'Ahmed Hatem',    'admin@voltcraft.com',   '$2a$10$5aKZOn8Va1i4fq63LBeg5.qayy8s6j/R.fuHiYC.3bTSlKkLa8hlK', 'ADMIN',    '+20-100-555-0101', 'VoltCraft HQ, Smart Village, Alexandria'),
(2, 'Mona El-Sayed',  'ops@voltcraft.com',     '$2a$10$5aKZOn8Va1i4fq63LBeg5.qayy8s6j/R.fuHiYC.3bTSlKkLa8hlK', 'ADMIN',    '+20-100-555-0102', 'VoltCraft Warehouse 2, Borg El Arab'),
(3, 'Sara Mansour',   'sara@example.com',      '$2a$10$0PjRS0QJTdROEKewhK7oeOTMICSxLQiOFX8nvpBLAu89Bjtcp8YfO', 'CUSTOMER', '+20-101-234-5601', '14 Fouad St, Al Attarin, Alexandria'),
(4, 'Omar Tarek',     'omar@example.com',      '$2a$10$0PjRS0QJTdROEKewhK7oeOTMICSxLQiOFX8nvpBLAu89Bjtcp8YfO', 'CUSTOMER', '+20-102-345-6702', '28 Corniche Rd, Stanley, Alexandria'),
(5, 'Nadia Farouk',   'nadia@example.com',     '$2a$10$0PjRS0QJTdROEKewhK7oeOTMICSxLQiOFX8nvpBLAu89Bjtcp8YfO', 'CUSTOMER', '+20-103-456-7803', '9 El Horreya Ave, Smouha, Alexandria'),
(6, 'Karim Nabil',    'karim@example.com',     '$2a$10$0PjRS0QJTdROEKewhK7oeOTMICSxLQiOFX8nvpBLAu89Bjtcp8YfO', 'CUSTOMER', '+20-104-567-8904', '52 Syria St, Roushdy, Alexandria'),
(7, 'Layla Hassan',   'layla@example.com',     '$2a$10$0PjRS0QJTdROEKewhK7oeOTMICSxLQiOFX8nvpBLAu89Bjtcp8YfO', 'CUSTOMER', '+20-105-678-9005', '71 Kafr Abdo Sq, Alexandria');

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES (5 Categories)
-- ----------------------------------------------------------------------------
INSERT INTO categories (category_id, name, description) VALUES
(1, 'Keyboards & Mice',     'Mechanical keyboards, precision wireless mice, and desk peripherals'),
(2, 'Monitors & Displays',  'High-refresh IPS/OLED monitors and ergonomic monitor arms'),
(3, 'Audio & Headsets',     'Studio headphones, ANC headsets, and USB condenser microphones'),
(4, 'Storage & Networking', 'NVMe solid-state drives, NAS storage, and Wi-Fi 6E/7 routers'),
(5, 'Power & Accessories',  'GaN fast chargers, Thunderbolt docks, and surge-protected hubs');

-- ----------------------------------------------------------------------------
-- 3. SUPPLIERS (4 Suppliers)
-- ----------------------------------------------------------------------------
INSERT INTO suppliers (supplier_id, name, contact_name, contact_email, phone, address) VALUES
(1, 'Apex Peripherals Co.',   'Hossam Adel',    'orders@apexperipherals.io', '+20-3-480-1100', 'Industrial Zone B, 10th of Ramadan City'),
(2, 'Lumina Display Corp.',   'Rania Magdy',    'supply@luminadisplay.io',   '+20-3-480-2200', 'Free Zone Block 4, Alexandria'),
(3, 'SoundWave Distributors', 'Tamer Khalil',   'b2b@soundwavedist.io',      '+20-2-275-3300', 'Maadi Tech Park, Cairo'),
(4, 'CoreTech Components',    'Youssef Gamal',  'fulfillment@coretech.io',   '+20-2-275-4400', 'Nasr City Logistics Hub, Cairo');

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS (14 Products — includes healthy, low-stock, and out-of-stock)
-- Note: Stock levels below reflect pre-order quantities; inserting seeded
-- order_items will decrement stock via trg_order_items_after_insert.
-- ----------------------------------------------------------------------------
INSERT INTO products (product_id, sku, name, description, category_id, supplier_id, unit_price, stock_qty, reorder_level, image_url, is_active) VALUES
(1,  'VC-KB-001', 'VoltCraft K75 Pro Mechanical Keyboard',   'Hot-swappable 75% gasket-mount aluminum mechanical keyboard with PBT keycaps.', 1, 1, 149.99, 28, 8,  'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80', 1),
(2,  'VC-MS-001', 'VoltCraft Viper Air Wireless Mouse',      '54g ultra-lightweight 26K DPI optical wireless gaming and productivity mouse.', 1, 1,  79.99, 40, 10, 'https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=600&q=80', 1),
(3,  'VC-MN-001', 'Lumina 27" QHD 165Hz IPS Monitor',        '2560x1440 Nano-IPS panel with 99% DCI-P3 color accuracy and USB-C PD.',         2, 2, 399.99, 15, 5,  'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80', 1),
(4,  'VC-MN-002', 'Lumina 34" Curved Ultrawide OLED',        '3440x1440 QD-OLED ultrawide monitor with 0.03ms response and 175Hz refresh.',   2, 2, 549.00,  5, 6,  'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=600&q=80', 1),
(5,  'VC-KB-002', 'Apex TKL Low-Profile Keyboard',           'Slim anodized wireless tactile mechanical keyboard with tri-mode Bluetooth.',    1, 1, 119.00, 22, 8,  'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=600&q=80', 1),
(6,  'VC-AU-001', 'SoundWave Studio ANC Wireless Headset',   'Hybrid active noise cancellation, 45hr battery, and lossless USB-C audio.',     3, 3, 249.00,  7, 8,  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80', 1),
(7,  'VC-AU-002', 'SoundWave Reference Studio Monitors',     'Pair of 5-inch bi-amplified studio monitor speakers with balanced TRS inputs.',   3, 3, 189.99, 18, 6,  'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=600&q=80', 1),
(8,  'VC-AU-003', 'SoundWave PodCast USB-C Microphone',      'Cardioid condenser USB-C desk mic with real-time zero-latency monitoring.',     3, 3,  59.99, 35, 10, 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=600&q=80', 1),
(9,  'VC-ST-001', 'CoreTech 2TB PCIe Gen4 NVMe SSD',         '7,400 MB/s read speed M.2 2280 NVMe SSD with graphene thermal spreader.',       4, 4, 129.99,  5, 10, 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=600&q=80', 1),
(10, 'VC-NT-001', 'CoreTech Tri-Band Wi-Fi 6E Mesh Router',  'AXE5400 Wi-Fi 6E gigabit router with 2.5GbE WAN port and WPA3 security.',       4, 4, 159.00,  1, 5,  'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=600&q=80', 1),
(11, 'VC-PW-001', 'VoltCraft 140W GaN 4-Port Charger',       'Compact GaN III USB-C PD 3.1 desktop charger for laptops, tablets, and phones.', 5, 4,  89.99, 14, 8,  'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=600&q=80', 1),
(12, 'VC-PW-002', 'VoltCraft Thunderbolt 4 Pro Dock',        '11-in-1 aluminum dock with 96W host charging, dual 4K60 HDMI, and 2.5G LAN.',  5, 4, 199.00, 10, 8,  'https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=600&q=80', 1),
(13, 'VC-MS-002', 'Apex Ergonomic Vertical Mouse',           '57-degree wrist-neutral wireless ergonomic mouse with silent switches.',        1, 1,  49.50, 25, 8,  'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80', 1),
(14, 'VC-MN-003', 'Lumina Dual Gas-Spring Monitor Arm',      'Heavy-duty dual VESA desk mount supporting displays up to 34 inches.',          2, 2,  69.00, 19, 6,  'https://images.unsplash.com/photo-1586210579191-33b45e38fa2c?auto=format&fit=crop&w=600&q=80', 1);

-- ----------------------------------------------------------------------------
-- 5. PROMO CODES (4 Promo Codes — active, limited-use, and expired)
-- Note: times_used starts at 0 and is incremented by trg_orders_after_insert
-- ----------------------------------------------------------------------------
INSERT INTO promo_codes (promo_code_id, code, description, discount_type, discount_value, min_order_amount, max_uses, times_used, expires_at, is_active) VALUES
(1, 'VOLT10',    '10% off orders over $50',             'PERCENT', 10.00,  50.00, 100, 0, '2027-12-31 23:59:59', 1),
(2, 'SAVE25',    '$25 off orders over $150',            'FIXED',   25.00, 150.00,  50, 0, '2027-12-31 23:59:59', 1),
(3, 'VIP50',     '$50 VIP discount (limited to 2 uses)', 'FIXED',  50.00, 200.00,   2, 0, '2027-06-30 23:59:59', 1),
(4, 'EXPIRED20', '20% off seasonal promo (expired)',    'PERCENT', 20.00,  40.00,  20, 0, '2025-01-01 00:00:00', 1);

-- ----------------------------------------------------------------------------
-- 6. PAST ORDERS, ORDER ITEMS & PAYMENTS
-- Triggers automatically validate stock/promo, decrement products.stock_qty,
-- and increment promo_codes.times_used.
-- ----------------------------------------------------------------------------
INSERT INTO orders (order_id, customer_id, promo_code_id, status, subtotal_amount, discount_amount, shipping_address, created_at) VALUES
(1, 3, 1,    'DELIVERED',  699.97, 70.00, '14 Fouad St, Al Attarin, Alexandria', '2026-11-28 11:15:00'),
(2, 4, NULL, 'DELIVERED',  429.96,  0.00, '28 Corniche Rd, Stanley, Alexandria',   '2026-12-01 15:40:00'),
(3, 5, 2,    'SHIPPED',    808.98, 25.00, '9 El Horreya Ave, Smouha, Alexandria',  '2026-12-05 10:20:00'),
(4, 3, NULL, 'PROCESSING', 428.98,  0.00, '14 Fouad St, Al Attarin, Alexandria', '2026-12-09 18:05:00'),
(5, 6, 1,    'DELIVERED',  397.00, 39.70, '52 Syria St, Roushdy, Alexandria',      '2026-12-11 13:30:00'),
(6, 7, 3,    'PAID',       457.99, 50.00, '71 Kafr Abdo Sq, Alexandria',           '2026-12-14 09:50:00');

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
(1,  1, 2, 149.99),
(1,  3, 1, 399.99),
(2,  2, 3,  79.99),
(2,  7, 1, 189.99),
(3,  4, 1, 549.00),
(3,  9, 2, 129.99),
(4,  6, 1, 249.00),
(4, 11, 2,  89.99),
(5,  5, 2, 119.00),
(5, 10, 1, 159.00),
(6, 12, 2, 199.00),
(6,  8, 1,  59.99);

INSERT INTO payments (order_id, payment_method, amount, payment_status, transaction_ref, paid_at) VALUES
(1, 'CREDIT_CARD',      629.97, 'COMPLETED', 'TXN-VC-20261128-0001', '2026-11-28 11:15:02'),
(2, 'DEBIT_CARD',       429.96, 'COMPLETED', 'TXN-VC-20261201-0002', '2026-12-01 15:40:04'),
(3, 'CREDIT_CARD',      783.98, 'COMPLETED', 'TXN-VC-20261205-0003', '2026-12-05 10:20:03'),
(4, 'WALLET',           428.98, 'COMPLETED', 'TXN-VC-20261209-0004', '2026-12-09 18:05:05'),
(5, 'CASH_ON_DELIVERY', 357.30, 'COMPLETED', 'TXN-VC-20261211-0005', '2026-12-11 13:30:01'),
(6, 'CREDIT_CARD',      407.99, 'COMPLETED', 'TXN-VC-20261214-0006', '2026-12-14 09:50:02');

-- Post-order resulting stock_qty check:
--   Product 4 (Lumina OLED):  4 left (reorder 6)  -> LOW_STOCK
--   Product 6 (Studio ANC):   6 left (reorder 8)  -> LOW_STOCK
--   Product 9 (2TB NVMe SSD): 3 left (reorder 10) -> LOW_STOCK
--   Product 10 (Wi-Fi 6E):    0 left (reorder 5)  -> OUT_OF_STOCK
--   Product 12 (TB4 Dock):    8 left (reorder 8)  -> LOW_STOCK

-- ----------------------------------------------------------------------------
-- 7. CUSTOMER SHOPPING CARTS
-- ----------------------------------------------------------------------------
INSERT INTO carts (cart_id, customer_id) VALUES
(1, 3),
(2, 4),
(3, 5),
(4, 6),
(5, 7);

INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(1,  2, 1),
(1, 13, 1),
(2,  1, 1);

-- ----------------------------------------------------------------------------
-- 8. SUPPLIER ORDERS (2 PENDING for Admin A3 confirmation + 1 RECEIVED)
-- ----------------------------------------------------------------------------
INSERT INTO supplier_orders (supplier_order_id, supplier_id, admin_id, status, notes, ordered_at, received_at) VALUES
(1, 2, 1, 'PENDING',  'Urgent restock for ultrawide OLED monitors running below reorder threshold.', '2026-12-13 10:00:00', NULL),
(2, 4, 2, 'PENDING',  'Replenish NVMe SSDs and out-of-stock Wi-Fi 6E routers.',                    '2026-12-14 14:30:00', NULL),
(3, 1, 1, 'RECEIVED', 'Completed November batch of K75 mechanical keyboards.',                     '2026-11-20 09:00:00', '2026-11-23 16:45:00');

INSERT INTO supplier_order_items (supplier_order_id, product_id, quantity, unit_cost) VALUES
(1,  4, 12, 390.00),
(2,  9, 20,  85.00),
(2, 10, 15, 110.00),
(3,  1, 10,  95.00);

-- ----------------------------------------------------------------------------
-- 9. ANALYTICAL DML QUERIES (GROUP BY & HAVING)
--    Compatible with MySQL 8.0+ ONLY_FULL_GROUP_BY mode.
--    Note: WHERE filters rows BEFORE grouping; HAVING filters groups AFTER.
-- ----------------------------------------------------------------------------

-- 9.1 High-Value or Repeat Customers (orders >= 2 OR total spent >= 500)
SELECT u.user_id,
       u.full_name,
       u.email,
       COUNT(o.order_id) AS order_count,
       COALESCE(SUM(o.total_amount), 0) AS total_spent,
       MAX(o.created_at) AS last_order_at
FROM users u
INNER JOIN orders o ON o.customer_id = u.user_id
WHERE o.status <> 'CANCELLED'
GROUP BY u.user_id, u.full_name, u.email
HAVING COUNT(o.order_id) >= 2
    OR SUM(o.total_amount) >= 500.00
ORDER BY total_spent DESC, order_count DESC;

-- 9.2 Top-Performing Categories (category revenue >= 500)
SELECT c.category_id,
       c.name AS category_name,
       SUM(oi.quantity) AS units_sold,
       SUM(oi.quantity * oi.unit_price) AS category_revenue
FROM categories c
INNER JOIN products p ON p.category_id = c.category_id
INNER JOIN order_items oi ON oi.product_id = p.product_id
INNER JOIN orders o ON o.order_id = oi.order_id
WHERE o.status <> 'CANCELLED'
GROUP BY c.category_id, c.name
HAVING SUM(oi.quantity * oi.unit_price) >= 500.00
ORDER BY category_revenue DESC;

-- 9.3 Best-Selling Products (at least 2 units sold)
SELECT p.product_id,
       p.sku,
       p.name,
       c.name AS category_name,
       SUM(oi.quantity) AS units_sold,
       SUM(oi.quantity * oi.unit_price) AS revenue_generated
FROM order_items oi
INNER JOIN orders o ON o.order_id = oi.order_id
INNER JOIN products p ON p.product_id = oi.product_id
INNER JOIN categories c ON c.category_id = p.category_id
WHERE o.status <> 'CANCELLED'
GROUP BY p.product_id, p.sku, p.name, c.name
HAVING SUM(oi.quantity) >= 2
ORDER BY units_sold DESC, revenue_generated DESC;

-- 9.4 Promo Codes with Meaningful Discount Impact (>= 1 order AND total discount >= 50)
SELECT pc.promo_code_id,
       pc.code,
       pc.discount_type,
       COUNT(o.order_id) AS orders_count,
       COALESCE(SUM(o.discount_amount), 0) AS total_discount_granted,
       COALESCE(SUM(o.total_amount), 0) AS revenue_with_promo
FROM promo_codes pc
LEFT JOIN orders o
    ON o.promo_code_id = pc.promo_code_id
   AND o.status <> 'CANCELLED'
GROUP BY pc.promo_code_id, pc.code, pc.discount_type
HAVING COUNT(o.order_id) >= 1
   AND COALESCE(SUM(o.discount_amount), 0) >= 50.00
ORDER BY total_discount_granted DESC;

-- 9.5 Pending Supplier Purchase Orders Above Cost Threshold (estimated cost >= 3000)
SELECT so.supplier_order_id,
       s.name AS supplier_name,
       u.full_name AS requested_by,
       COUNT(soi.supplier_order_item_id) AS line_count,
       SUM(soi.quantity) AS total_units,
       SUM(soi.quantity * soi.unit_cost) AS estimated_cost
FROM supplier_orders so
INNER JOIN suppliers s ON s.supplier_id = so.supplier_id
INNER JOIN users u ON u.user_id = so.admin_id
INNER JOIN supplier_order_items soi ON soi.supplier_order_id = so.supplier_order_id
WHERE so.status = 'PENDING'
GROUP BY so.supplier_order_id, s.name, u.full_name
HAVING SUM(soi.quantity * soi.unit_cost) >= 3000.00
ORDER BY estimated_cost DESC;
