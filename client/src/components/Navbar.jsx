import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    notify('You have been logged out securely.');
    navigate(isAdmin ? '/admin/login' : '/');
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`hp-header ${isAdmin ? 'hp-header--admin' : ''}`}>
      <div className="container py-2">
        <div className="d-flex align-items-center justify-content-between gap-3">
          <Link
            to={isAdmin ? '/admin' : user ? '/dashboard' : '/'}
            className="hp-brand"
            onClick={closeMenu}
          >
            <span className="hp-brand-mark" aria-hidden="true">
              H
            </span>
            <div>
              <div className="fs-4 font-display lh-1">HotelPro</div>
              <small
                className="d-block"
                style={{
                  fontSize: '0.7rem',
                  letterSpacing: '0.08em',
                  opacity: isAdmin ? 0.85 : 0.72,
                }}
              >
                {isAdmin ? 'OPERATIONS CONSOLE' : 'BOUTIQUE HOSPITALITY'}
              </small>
            </div>
          </Link>

          <button
            type="button"
            className={`btn d-lg-none ${isAdmin ? 'btn-outline-light' : 'btn-outline-secondary'}`}
            style={{ minWidth: 44, minHeight: 44 }}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>

          <nav
            id="primary-navigation"
            aria-label="Primary"
            className={`${
              menuOpen ? 'd-flex flex-column position-absolute start-0 end-0 top-100 p-3 shadow-lg' : 'd-none'
            } d-lg-flex flex-lg-row align-items-lg-center gap-2`}
            style={
              menuOpen
                ? {
                    backgroundColor: isAdmin ? '#14263b' : '#ffffff',
                    borderBottom: '1px solid var(--hp-border)',
                    zIndex: 1040,
                  }
                : undefined
            }
          >
            {isAdmin ? (
              <>
                <NavLink
                  to="/admin"
                  end
                  className="hp-nav-link"
                  onClick={closeMenu}
                >
                  <LayoutDashboard size={17} aria-hidden="true" />
                  <span>Admin Dashboard</span>
                </NavLink>
                <span
                  className="px-3 py-2 rounded-pill small fw-semibold"
                  style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#f6eedb' }}
                >
                  Welcome, {user.name}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-2"
                  style={{ minHeight: 42 }}
                  onClick={handleLogout}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : user ? (
              <>
                <NavLink to="/dashboard" className="hp-nav-link" onClick={closeMenu}>
                  <Home size={17} aria-hidden="true" />
                  <span>Home</span>
                </NavLink>
                <NavLink to="/rooms" className="hp-nav-link" onClick={closeMenu}>
                  <BedDouble size={17} aria-hidden="true" />
                  <span>Rooms</span>
                </NavLink>
                <NavLink to="/my-bookings" className="hp-nav-link" onClick={closeMenu}>
                  <CalendarCheck size={17} aria-hidden="true" />
                  <span>My Bookings</span>
                </NavLink>
                <NavLink to="/profile" className="hp-nav-link" onClick={closeMenu}>
                  <UserCircle size={17} aria-hidden="true" />
                  <span>Profile</span>
                </NavLink>
                <span className="px-2 small fw-semibold text-muted d-none d-xl-inline">
                  Hi, {user.name}
                </span>
                <button
                  type="button"
                  className="btn btn-hp-outline btn-sm d-inline-flex align-items-center gap-2"
                  onClick={handleLogout}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <NavLink to="/" end className="hp-nav-link" onClick={closeMenu}>
                  <Home size={17} aria-hidden="true" />
                  <span>Home</span>
                </NavLink>
                <NavLink to="/rooms" className="hp-nav-link" onClick={closeMenu}>
                  <BedDouble size={17} aria-hidden="true" />
                  <span>Rooms</span>
                </NavLink>
                <NavLink to="/login" className="hp-nav-link" onClick={closeMenu}>
                  <LogIn size={17} aria-hidden="true" />
                  <span>Customer Login</span>
                </NavLink>
                <NavLink to="/admin/login" className="hp-nav-link" onClick={closeMenu}>
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span>Admin</span>
                </NavLink>
                <Link
                  to="/register"
                  className="btn btn-hp-primary btn-sm d-inline-flex align-items-center gap-2"
                  onClick={closeMenu}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  <span>Register</span>
                </Link>
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
