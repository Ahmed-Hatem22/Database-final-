# Technical Report: VoltCraft E-Commerce Order Processing System

**Course:** Introduction to Database Systems — Project (Fall 2026)  
**Group ID:** `project-group-01`  
**Store Domain:** VoltCraft Electronics (Computer Hardware, Peripherals & Accessories)

---

## 1. Project Team

| Member | Student ID |
| :--- | :--- |
| Ahmed Hatem | 2304158 |
| Yossef Amr | 2304193 |
| Mina Hany | 2304072 |
| Yassin Mohamed | 2304064 |

---

## 2. System Features Overview

### Architecture

The React/Vite client renders customer and administrator screens. It sends JSON requests through the Vite `/api` proxy to an Express API. The API authenticates users with JWT bearer tokens, applies role checks, and uses a `mysql2/promise` connection pool to access MySQL 8.0. State-changing multi-step operations run in transactions; schema constraints and triggers enforce critical business rules at the database layer.

<div class="arch-flow">
<div><strong>React + Vite</strong><span>Customer storefront<br>Admin console<br>Light/dark theme</span></div>
<b>JSON /api</b>
<div><strong>Express REST API</strong><span>JWT authentication<br>Customer/Admin RBAC<br>Validation + transactions</span></div>
<b>mysql2</b>
<div><strong>MySQL 8.0</strong><span>12 InnoDB tables<br>Constraints + indexes<br>11 business triggers</span></div>
</div>

### Part I — Admin Features (`A1`–`A5`)
- **A1 Products:** Create new products and update existing product attributes (SKU, name, description, category, supplier, unit price, stock quantity, reorder level, active status).
- **A2 Stock:** Track real-time stock quantities alongside `reorder_level` thresholds and pending incoming supplier units; edit on-hand quantities directly with non-negative integer validation; create supplier restock orders when stock runs low (`stock_qty <= reorder_level`).
- **A3 Supplier Orders:** Confirm arrival of `PENDING` supplier orders (`PENDING` → `RECEIVED`), automatically incrementing `products.stock_qty` via a database trigger inside an ACID transaction.
- **A4 Promo Codes:** Create, edit, and toggle promo codes supporting `PERCENT` and `FIXED` discounts, `min_order_amount`, `max_uses`, and `expires_at`.
- **A5 Reports:** Five real-time SQL analytical reports:
  1. **Sales Report** (net revenue, gross sales, total discounts, average order value, daily breakdown with date filtering)
  2. **Top Customers** (ranked by total spend and completed order count)
  3. **Best Sellers** (ranked by units sold and revenue generated)
  4. **Pending Supplier Orders** (open POs with supplier contact, unit counts, and estimated cost)
  5. **Promo Code Usage** (uses vs. cap, total discount granted, and revenue attributed per code)
- **Order Fulfillment:** A dedicated admin screen lists all customer orders, customers, line items, shipping address, payment details, total, and status; admins can update order status. Cancellation restores stock and releases promo usage through database triggers.

### Part II — Customer Features (`C1`–`C5`)
- **C1 Account:** Customer registration (atomically provisions `users` + `carts` rows), login, logout, and profile/password updates.
- **C2 Search:** Keyword search (name, SKU, description, category), category filtering, availability filtering (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), and price/name sorting. Available to both Customers and Admins.
- **C3 Cart:** Persistent database-backed cart (`carts` + `cart_items`) with add, quantity update, remove item, and clear cart operations.
- **C4 Checkout:** Atomic checkout supporting shipping address entry, payment method selection (`CREDIT_CARD`, `DEBIT_CARD`, `WALLET`, `CASH_ON_DELIVERY`), and optional promo code validation & discount application.
- **C5 Orders:** Customer order history displaying itemized unit-price snapshots, applied promo discounts, shipping address, payment transaction reference, and fulfillment status.

### Shared User Experience
- **Theme:** A global light/dark mode toggle with browser-persisted preference and high-contrast dark surfaces, text, forms, and order/availability status badges.

---

## 3. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o| CARTS : "owns (1:1)"
    USERS ||--o{ ORDERS : "places (1:N)"
    USERS ||--o{ SUPPLIER_ORDERS : "creates (1:N)"
    CATEGORIES ||--o{ PRODUCTS : "classifies (1:N)"
    SUPPLIERS ||--o{ PRODUCTS : "supplies (1:N)"
    SUPPLIERS ||--o{ SUPPLIER_ORDERS : "receives (1:N)"
    CARTS ||--o{ CART_ITEMS : "contains (1:N)"
    PRODUCTS ||--o{ CART_ITEMS : "in_cart (1:N)"
    ORDERS ||--o{ ORDER_ITEMS : "includes (1:N)"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered_in (1:N)"
    ORDERS ||--|| PAYMENTS : "settled_by (1:1)"
    PROMO_CODES ||--o{ ORDERS : "discounts (1:N)"
    SUPPLIER_ORDERS ||--o{ SUPPLIER_ORDER_ITEMS : "lists (1:N)"
    PRODUCTS ||--o{ SUPPLIER_ORDER_ITEMS : "restocked_in (1:N)"
```

### Cardinality & Participation Summary
- **`USERS` ↔ `CARTS` (1:1):** Every `CUSTOMER` has at most one persistent shopping cart (`uq_carts_customer`). Deleting a user cascades to their cart.
- **`CATEGORIES` / `SUPPLIERS` → `PRODUCTS` (1:N):** Each product belongs to exactly one category and one primary supplier (`ON DELETE RESTRICT` prevents orphaning products).
- **`CARTS` ↔ `PRODUCTS` via `CART_ITEMS` (M:N):** Resolved into an associative entity with composite primary key `(cart_id, product_id)` and attribute `quantity`.
- **`ORDERS` ↔ `PRODUCTS` via `ORDER_ITEMS` (M:N):** Resolved into `order_items` capturing `quantity` and historical `unit_price` snapshot.
- **`ORDERS` ↔ `PAYMENTS` (1:1):** Each completed checkout produces one payment record (`uq_payments_order`).
- **`PROMO_CODES` → `ORDERS` (1:N optional):** An order optionally references one `promo_code_id` (`NULL` when no promo is applied).
- **`SUPPLIER_ORDERS` ↔ `PRODUCTS` via `SUPPLIER_ORDER_ITEMS` (M:N):** Allows a single restock Purchase Order to replenish one or more products from the same supplier.

---

## 4. Relational Schema Overview

All 12 tables reside in `ecommerce_order_system` (`InnoDB`, `utf8mb4`):

1. **`users`** (`user_id` PK, `full_name`, `email` UQ, `password_hash`, `role`, `phone`, `shipping_address`, `created_at`, `updated_at`)
2. **`categories`** (`category_id` PK, `name` UQ, `description`, `created_at`)
3. **`suppliers`** (`supplier_id` PK, `name` UQ, `contact_name`, `contact_email` UQ, `phone`, `address`, `created_at`)
4. **`products`** (`product_id` PK, `sku` UQ, `name`, `description`, `category_id` FK, `supplier_id` FK, `unit_price`, `stock_qty`, `reorder_level`, `image_url`, `is_active`, `created_at`, `updated_at`)
5. **`carts`** (`cart_id` PK, `customer_id` UQ FK, `created_at`, `updated_at`)
6. **`cart_items`** (`cart_id` PK/FK, `product_id` PK/FK, `quantity`, `added_at`)
7. **`promo_codes`** (`promo_code_id` PK, `code` UQ, `description`, `discount_type`, `discount_value`, `min_order_amount`, `max_uses`, `times_used`, `expires_at`, `is_active`, `created_at`)
8. **`orders`** (`order_id` PK, `customer_id` FK, `promo_code_id` FK NULL, `status`, `subtotal_amount`, `discount_amount`, `total_amount` GENERATED, `shipping_address`, `created_at`, `updated_at`)
9. **`order_items`** (`order_item_id` PK, `order_id` FK, `product_id` FK, `quantity`, `unit_price`, UQ `(order_id, product_id)`)
10. **`payments`** (`payment_id` PK, `order_id` UQ FK, `payment_method`, `amount`, `payment_status`, `transaction_ref` UQ, `paid_at`)
11. **`supplier_orders`** (`supplier_order_id` PK, `supplier_id` FK, `admin_id` FK, `status`, `notes`, `ordered_at`, `received_at`)
12. **`supplier_order_items`** (`supplier_order_item_id` PK, `supplier_order_id` FK, `product_id` FK, `quantity`, `unit_cost`, UQ `(supplier_order_id, product_id)`)

---

## 5. Normalization Proof (`1NF` → `2NF` → `3NF` / `BCNF`)

### Step 1: Unnormalized Form (UNF) → First Normal Form (1NF)
In an unnormalized order spreadsheet, a single order row contains repeating product lists (`items = [{sku, name, qty, price}, ...]`) and multi-valued supplier/customer details.  
To satisfy **1NF**:
- Every attribute holds an **atomic** scalar value (no arrays, CSV strings, or repeating groups).
- Every table has an explicit **Primary Key** (`order_id`, `product_id`, `(cart_id, product_id)`, etc.).
- Repeating line items were split into separate child tables: `order_items`, `cart_items`, and `supplier_order_items`.

### Step 2: 1NF → Second Normal Form (2NF)
A relation is in **2NF** if it is in 1NF and has **no partial dependencies** of non-key attributes on a proper subset of a composite primary key.
- In `cart_items(cart_id, product_id, quantity, added_at)`, the composite PK is `(cart_id, product_id)`. Both `quantity` and `added_at` depend on the **full** composite key `(cart_id, product_id)` — not on `cart_id` alone or `product_id` alone. Product name and unit price are NOT stored in `cart_items`; they remain in `products` keyed by `product_id`.
- In `order_items(order_item_id, order_id, product_id, quantity, unit_price)`, `quantity` and `unit_price` (the historical checkout price of that product in that order) depend on the full `(order_id, product_id)` pair / `order_item_id` PK, whereas product title and SKU stay in `products`.
- All other tables use single-column primary keys, which trivially eliminates partial dependencies.

### Step 3: 2NF → Third Normal Form (3NF)
A relation is in **3NF** if it is in 2NF and has **no transitive dependencies** (`PK → A → B` where `A` is a non-key attribute).
- **Decomposing `products`:** Storing `category_name`, `category_description`, `supplier_name`, `supplier_email`, and `supplier_phone` inside `products` would create transitive dependencies (`product_id → category_id → category_name` and `product_id → supplier_id → supplier_email`). Extracting `categories` and `suppliers` eliminates update/insert/delete anomalies.
- **Decomposing `orders` and `users`:** Customer profile attributes (`full_name`, `email`, `phone`) depend on `user_id` in `users`, not on `order_id`. Note that `orders.shipping_address` is intentionally recorded as an **event-time snapshot** of where that specific order was shipped (a customer updating their profile address later must not rewrite historical invoices). Similarly, `order_items.unit_price` is an **event-time price snapshot** so future catalog price edits do not alter past order receipts.
- **Decomposing `orders` and `promo_codes`:** Promo metadata (`code`, `discount_type`, `discount_value`, `min_order_amount`) resides exclusively in `promo_codes`; `orders` stores only `promo_code_id` and the frozen `discount_amount` applied at checkout.
- **Derived Total Integrity:** `orders.total_amount` is defined as a MySQL 8.0 `GENERATED ALWAYS AS (subtotal_amount - discount_amount) STORED` column, guaranteeing mathematical consistency without update anomalies.

Therefore, every relation in the schema satisfies **3NF** (and **BCNF**, since every determinant in each table is a candidate key).

---

## 6. Database Constraints & Triggers (`D2`)

Data validity is enforced directly inside MySQL 8.0 rather than relying solely on application code:

### Key `CHECK` & `FOREIGN KEY` Constraints
- `products`: `unit_price > 0`, `stock_qty >= 0`, `reorder_level >= 0`, `is_active IN (0, 1)`; `ON DELETE RESTRICT` on `category_id` and `supplier_id`.
- `promo_codes`: percentage discounts bounded `0 < discount_value <= 100`, fixed discounts `> 0`, `min_order_amount >= 0`, `max_uses IS NULL OR times_used <= max_uses`.
- `orders`: `subtotal_amount >= 0`, `discount_amount >= 0 AND discount_amount <= subtotal_amount`, `CHAR_LENGTH(TRIM(shipping_address)) >= 5`.
- `cart_items`, `order_items`, `supplier_order_items`: `quantity > 0`, `unit_price > 0`, `unit_cost > 0`.

### Database Triggers (`database_DDL.sql`)
1. **`trg_orders_before_insert`**: Verifies `customer_id` belongs to a `CUSTOMER` role; validates `promo_code_id` is active, unexpired, within `max_uses`, and meets `min_order_amount`.
2. **`trg_orders_after_insert`**: Atomically increments `promo_codes.times_used`.
3. **`trg_orders_before_update`**: Blocks transitioning a `CANCELLED` order back to an active state.
4. **`trg_orders_after_update`**: Restores `products.stock_qty` and decrements `promo_codes.times_used` when an order is marked `CANCELLED`.
5. **`trg_order_items_before_insert`**: Verifies the product is active and `stock_qty >= NEW.quantity` before inserting an order line item.
6. **`trg_order_items_after_insert`**: Deducts `NEW.quantity` from `products.stock_qty`.
7. **`trg_supplier_orders_before_insert`**: Ensures only `ADMIN` users can create supplier purchase orders.
8. **`trg_soi_before_insert`**: Ensures every `supplier_order_items.product_id` actually belongs to `supplier_orders.supplier_id`.
9. **`trg_payments_before_insert`**: Ensures `payments.amount` matches `orders.total_amount`.
10. **`trg_supplier_orders_before_update`**: Enforces `PENDING → RECEIVED | CANCELLED` state transitions and stamps `received_at`.
11. **`trg_supplier_orders_after_update`**: Automatically adds ordered quantities from `supplier_order_items` to `products.stock_qty` when status transitions `PENDING → RECEIVED`.

---

## 7. ACID Transactions (`D3`)

All multi-step state mutations execute inside explicit `conn.beginTransaction()` / `conn.commit()` / `conn.rollback()` blocks (`website/backend/src/config/db.js`):

1. **Customer Checkout (`POST /api/orders/checkout`):**
   - Locks the customer's `carts` row, locks all referenced `products` rows ordered by `product_id ASC` (`FOR UPDATE` prevents race-condition overselling and deadlocks), and locks the `promo_codes` row if applied.
   - Inserts `orders`, `order_items` (trigger deducts stock), and `payments`, then clears `cart_items`.
   - If any trigger, constraint, or stock check fails, the entire transaction rolls back so no partial order, orphaned payment, or missing stock occurs.
2. **Supplier Arrival Confirmation (`PATCH /api/admin/supplier-orders/:id/confirm`):**
   - Locks the `supplier_orders` row `FOR UPDATE`, verifies `status = 'PENDING'`, and updates `status = 'RECEIVED'`, atomically triggering stock replenishment across all PO line items.
3. **Customer Registration (`POST /api/auth/register`):**
   - Atomically creates both the `users` account and its 1:1 `carts` record.

---

## 8. Screen-to-Schema & API Mapping

| Screen / Route | User Role | Requirement | Backend Endpoints | Primary Database Tables & Triggers |
| :--- | :--- | :--- | :--- | :--- |
| `/login`, `/register`, `/profile` | Customer / Admin | `C1` | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me`, `POST /api/auth/logout` | `users`, `carts` |
| `/` (Storefront Catalog) | Public / Customer / Admin | `C2` | `GET /api/products`, `GET /api/products/meta` | `products`, `categories`, `suppliers` |
| `/cart` (Shopping Cart) | Customer | `C3` | `GET/DELETE /api/cart`, `POST/PUT/DELETE /api/cart/items` | `carts`, `cart_items`, `products` |
| `/checkout` (Checkout & Pay) | Customer | `C4` | `POST /api/orders/preview-promo`, `POST /api/orders/checkout` | `orders`, `order_items`, `payments`, `promo_codes`, `products`, `cart_items` (`T1`, `T2`, `T5`, `T6`, `T7c`) |
| `/orders` (Order History) | Customer | `C5` | `GET /api/orders` | `orders`, `order_items`, `payments`, `promo_codes`, `products` |
| `/admin/products` | Admin | `A1`, `C2` | `GET/POST /api/products`, `PUT /api/products/:id` | `products`, `categories`, `suppliers` |
| `/admin/stock` | Admin | `A2` | `GET /api/admin/stock`, `PATCH /api/admin/stock/:id`, `POST /api/admin/supplier-orders` | `products`, `suppliers`, `supplier_orders`, `supplier_order_items` (`T7`, `T7b`) |
| `/admin/supplier-orders` | Admin | `A3` | `GET /api/admin/supplier-orders`, `PATCH .../confirm`, `PATCH .../cancel` | `supplier_orders`, `supplier_order_items`, `products` (`T8`, `T9`) |
| `/admin/promos` | Admin | `A4` | `GET/POST /api/admin/promo-codes`, `PUT /api/admin/promo-codes/:id` | `promo_codes` |
| `/admin/orders` | Admin | Order Fulfillment | `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status` | `orders`, `order_items`, `users`, `payments`, `products` (`T3`, `T4`) |
| `/admin/reports` | Admin | `A5` | `GET /api/admin/reports` | `orders`, `order_items`, `users`, `products`, `supplier_orders`, `promo_codes` |

---

## 9. Screen-by-Screen Evidence

The following captures were taken from the running application with the seeded MySQL data. The screenshots represent all routed screens; authenticated views are shown using the Admin or Customer demo session as appropriate.

<div class="screens-grid">
<figure><img src="report-assets/storefront.png" alt="Storefront catalog screen"><figcaption>Storefront catalog — search, category, availability, and sort controls.</figcaption></figure>
<figure><img src="report-assets/login.png" alt="Login screen"><figcaption>Login — customer and administrator authentication.</figcaption></figure>
<figure><img src="report-assets/register.png" alt="Registration screen"><figcaption>Registration — create a customer account and provision its cart.</figcaption></figure>
<figure><img src="report-assets/profile-customer.png" alt="Customer profile screen"><figcaption>Profile — customer contact, address, and password settings.</figcaption></figure>
<figure><img src="report-assets/cart.png" alt="Shopping cart screen"><figcaption>Cart — persistent items, quantities, and totals.</figcaption></figure>
<figure><img src="report-assets/checkout.png" alt="Checkout screen"><figcaption>Checkout — shipping, payment method, promo validation, and final review.</figcaption></figure>
<figure><img src="report-assets/customer-orders.png" alt="Customer order history screen"><figcaption>Customer orders — itemized receipts and fulfillment history.</figcaption></figure>
<figure><img src="report-assets/profile-admin.png" alt="Administrator profile screen"><figcaption>Administrator profile — shared account settings in the admin shell.</figcaption></figure>
<figure><img src="report-assets/admin-products.png" alt="Product administration screen"><figcaption>Products — create and edit catalog records.</figcaption></figure>
<figure><img src="report-assets/admin-stock.png" alt="Inventory management screen"><figcaption>Stock — on-hand quantity editing, low-stock indicators, and supplier reorder action.</figcaption></figure>
<figure><img src="report-assets/admin-supplier-orders.png" alt="Supplier orders screen"><figcaption>Supplier orders — review, receive, or cancel purchase orders.</figcaption></figure>
<figure><img src="report-assets/admin-promos.png" alt="Promo code administration screen"><figcaption>Promos — configure percentage/fixed codes, limits, and expiry.</figcaption></figure>
<figure><img src="report-assets/admin-orders.png" alt="Administrator order fulfillment screen"><figcaption>Admin orders — inspect every order and update fulfillment status.</figcaption></figure>
<figure><img src="report-assets/admin-reports.png" alt="Administrator reports screen"><figcaption>Reports — analytics for revenue, customers, best sellers, suppliers, and promo use.</figcaption></figure>
</div>

The theme switch is present in the global navigation on every route. Screenshots use the persisted dark theme so that the dark palette, readable text, and status badges can be evaluated consistently.

## 10. Verification and Scope Notes

- **Backend automated tests:** `npm test` — 7 tests passed, including pricing rules, stock status, transaction commit/rollback, SQL error mapping, JWT/RBAC, health/404 behavior, and invalid stock quantity validation.
- **Frontend production build:** `npm run build` — completed successfully.
- **Live screen verification:** the backend connected to MySQL and each routed screen loaded from the Vite frontend through the `/api` proxy.
- **Database seed:** `database_DML.sql` provides sample customers/admins, 14 catalog products, orders, carts, promo codes, and supplier purchase orders.
- **Payment scope:** payment methods and transaction references are recorded by the application; there is no external payment gateway integration.
- **Demo credentials:** credentials are defined in the seed script for local demonstration only. Replace demo passwords and secrets before any deployment.
