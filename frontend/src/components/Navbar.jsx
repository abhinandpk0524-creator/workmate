
import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const dashboardPath = user?.role === "ADMIN" || user?.is_staff ? "/admin/dashboard" : user?.role === "WORKER" ? (user?.verification_status === "APPROVED" ? "/worker/dashboard" : "/worker/verification") : "/customer/dashboard";

  const closeMenu = () => setMenuOpen(false);

  const navClass = ({ isActive }) =>
    `nav-link ${isActive ? "active" : ""}`;

  return (
    <nav className="wm-navbar">
      <div className="container navbar-inner">

        <Link
          to="/"
          className="wm-logo"
          onClick={closeMenu}
        >
          <span className="logo-icon">
            <i className="bi bi-tools"></i>
          </span>
          Work<span>Mate</span>
        </Link>

        <button
          className="mobile-menu-btn"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <i
            className={`bi ${
              menuOpen ? "bi-x-lg" : "bi-list"
            }`}
          ></i>
        </button>

        <div
          className={`nav-content ${
            menuOpen ? "show" : ""
          }`}
        >
          <div className="nav-links">

            <NavLink
              to="/"
              end
              className={navClass}
              onClick={closeMenu}
            >
              Home
            </NavLink>

            <Link
              to="/#services"
              className="nav-link"
              onClick={closeMenu}
            >
              Services
            </Link>

            <Link
              to="/#how-it-works"
              className="nav-link"
              onClick={closeMenu}
            >
              How It Works
            </Link>

          </div>

          <div className="nav-actions">
            {user ? <>
              <Link to={dashboardPath} className="login-btn" onClick={closeMenu}>Dashboard</Link>
              <button type="button" className="gradient-btn" onClick={() => { logout(); closeMenu(); }}>Logout</button>
            </> : <>
              <Link to="/login" className="login-btn" onClick={closeMenu}>Login</Link>
              <Link to="/register" className="gradient-btn" onClick={closeMenu}>Get Started <i className="bi bi-arrow-up-right"></i></Link>
            </>}
          </div>
        </div>

      </div>
    </nav>
  );
}

export default Navbar;
