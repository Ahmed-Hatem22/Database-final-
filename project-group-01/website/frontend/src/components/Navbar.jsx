import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Zap,
  ShoppingCart,
  Package,
  ClipboardList,
  User,
  LogOut,
  BarChart3,
  Tag,
  Truck,
  Boxes,
  Store,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, cart, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) =>
    location.pathname === path
      ? 'bg-brand-50 text-brand-700 font-semibold'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900';

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to={user?.role === 'ADMIN' ? '/admin/reports' : '/'} className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">VoltCraft</span>
              <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                {user?.role === 'ADMIN' ? 'Admin' : 'Store'}
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {user?.role === 'ADMIN' ? (
              <>
                <Link to="/admin/reports" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/reports')}`}>
                  <BarChart3 className="h-4 w-4" />
                  Reports
                </Link>
                <Link to="/admin/orders" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/orders')}`}>
                  <ClipboardList className="h-4 w-4" />
                  Orders
                </Link>
                <Link to="/admin/products" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/products')}`}>
                  <Package className="h-4 w-4" />
                  Products
                </Link>
                <Link to="/admin/stock" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/stock')}`}>
                  <Boxes className="h-4 w-4" />
                  Stock & Reorder
                </Link>
                <Link to="/admin/supplier-orders" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/supplier-orders')}`}>
                  <Truck className="h-4 w-4" />
                  Supplier Orders
                </Link>
                <Link to="/admin/promos" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/admin/promos')}`}>
                  <Tag className="h-4 w-4" />
                  Promos
                </Link>
                <Link to="/" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/')}`}>
                  <Store className="h-4 w-4" />
                  Catalog
                </Link>
              </>
            ) : (
              <>
                <Link to="/" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/')}`}>
                  <Store className="h-4 w-4" />
                  Catalog
                </Link>
                {user && (
                  <>
                    <Link to="/cart" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/cart')}`}>
                      <ShoppingCart className="h-4 w-4" />
                      Cart
                      {cart.totalItems > 0 && (
                        <span className="ml-0.5 rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                          {cart.totalItems}
                        </span>
                      )}
                    </Link>
                    <Link to="/orders" className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isActive('/orders')}`}>
                      <ClipboardList className="h-4 w-4" />
                      My Orders
                    </Link>
                  </>
                )}
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-secondary px-2.5 py-1.5"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {user ? (
            <>
              <Link
                to="/profile"
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${isActive('/profile')}`}
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{user.fullName}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn-secondary py-1.5 text-xs">
                <LogOut className="h-3.5 w-3.5" />
                Log Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary py-1.5">
                Log In
              </Link>
              <Link to="/register" className="btn-primary py-1.5">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
