# VoltCraft Electronics — E-Commerce Order Processing System

Production-grade **E-Commerce Order Processing System** built with **MySQL 8.0+**, **Node.js (Express.js + `mysql2/promise`)**, and **React (Vite) + Tailwind CSS**.

## Team Members

| Name | ID |
| :--- | :--- |
| Ahmed Hatem | 2304158 |
| Yossef Amr | 2304193 |
| Mina Hany | 2304072 |
| Yassin Mohamed | 2304064 |

## Project Structure

```text
project-group-01/
├── README.md            # Setup, environment configuration, and run instructions
├── database_DDL.sql     # MySQL 8.0+ schema: 12 3NF tables, indexes, CHECK/FK constraints, 11 triggers
├── database_DML.sql     # Seed data covering all Admin (A1-A5) and Customer (C1-C5) workflows
├── report_draft.md      # Technical report (1NF -> 2NF -> 3NF, ERD, schema, triggers, screens)
└── website/
    ├── backend/         # Express REST API, JWT auth, parameterized mysql2 queries & ACID transactions
    └── frontend/        # React + Vite + Tailwind CSS storefront and admin dashboard
```

---

## Prerequisites

- **MySQL Server 8.0+** (running on port `3306` by default)
- **Node.js 18+** (tested on Node `v22.23.5`) and **npm 9+**

---

## Step 1: Initialize the MySQL Database

Open a terminal in `project-group-01/` and run the DDL and DML scripts against your MySQL 8.0 server:

```powershell
# PowerShell
Get-Content .\database_DDL.sql -Raw | mysql -u root -p
Get-Content .\database_DML.sql -Raw | mysql -u root -p
```

Or inside Bash / MySQL CLI:

```bash
mysql -u root -p < database_DDL.sql
mysql -u root -p < database_DML.sql
```

This creates the `ecommerce_order_system` database with 12 normalized tables, `CHECK` constraints, `FOREIGN KEY` rules, 11 triggers, and full seed data.

---

## Step 2: Configure & Run the Backend API

```bash
cd website/backend
cp .env.example .env
```

Edit `website/backend/.env` and set your MySQL password and JWT secret:

```env
PORT=5000
NODE_ENV=development
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=ecommerce_order_system
JWT_SECRET=replace_with_a_strong_random_secret
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
```

Install dependencies and start the API server:

```bash
npm install
npm test        # Runs unit & RBAC route tests (no DB mutation)
npm run verify:e2e  # Runs full live MySQL + Express E2E verification (C1-C5, A1-A5, triggers)
npm run dev     # Starts API on http://localhost:5000
```

Verify health endpoint: `GET http://localhost:5000/api/health`

---

## Step 3: Run the Frontend Client

In a second terminal:

```bash
cd website/frontend
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173 (proxies /api -> localhost:5000)
```

Open **http://localhost:5173** in your browser.

For a production frontend bundle:

```bash
npm run build
```

---

## Demo Accounts (Seeded in `database_DML.sql`)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@voltcraft.com` | `Admin@123` | Products (`A1`), Stock & Reorder (`A2`), Supplier Arrival (`A3`), Promos (`A4`), Reports (`A5`), Search (`C2`) |
| **Admin** | `ops@voltcraft.com` | `Admin@123` | Same Admin capabilities |
| **Customer** | `sara@example.com` | `Customer@123` | Account (`C1`), Search (`C2`), Cart (`C3`), Checkout + Promo (`C4`), Past Orders (`C5`) |
| **Customer** | `omar@example.com` | `Customer@123` | Same Customer capabilities |

### Seeded Promo Codes for Testing Checkout (`C4`)

- `VOLT10` — 10% off orders >= $50
- `SAVE25` — $25 off orders >= $150
- `VIP50` — $50 off orders >= $200 (limited to 2 total uses; 1 remaining)
- `EXPIRED20` — Expired code (demonstrates database trigger rejection)

---

## Key REST API Endpoints

| Area | Method & Path | Description |
| :--- | :--- | :--- |
| **Auth (`C1`)** | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me`, `POST /api/auth/logout` | Sign up, login, profile update, logout |
| **Catalog (`C2`, `A1`)** | `GET /api/products`, `GET /api/products/meta`, `POST /api/products`, `PUT /api/products/:id` | Search/filter products; Admin create/update |
| **Cart (`C3`)** | `GET /api/cart`, `POST /api/cart/items`, `PUT/DELETE /api/cart/items/:productId`, `DELETE /api/cart` | Persistent MySQL shopping cart |
| **Checkout & Orders (`C4`, `C5`)** | `POST /api/orders/preview-promo`, `POST /api/orders/checkout`, `GET /api/orders` | Atomic checkout transaction & order history |
| **Stock & Suppliers (`A2`, `A3`)** | `GET /api/admin/stock`, `GET/POST /api/admin/supplier-orders`, `PATCH /api/admin/supplier-orders/:id/confirm` | Low-stock reorder & arrival stock increment |
| **Promos (`A4`)** | `GET/POST /api/admin/promo-codes`, `PUT /api/admin/promo-codes/:id` | Create & manage promo codes |
| **Reports (`A5`)** | `GET /api/admin/reports` | Sales, top customers, best sellers, pending POs, promo usage |
