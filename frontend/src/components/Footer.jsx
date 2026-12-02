
import React from "react";
import { Link } from "react-router-dom";

const currentYear = new Date().getFullYear();

function Footer() {
  return (
    <footer className="wm-footer">
      <div className="container">

        <div className="row gy-4">

          <div className="col-lg-5 col-md-6">
            <Link to="/" className="wm-logo footer-logo">
              <span className="logo-icon">
                <i className="bi bi-tools"></i>
              </span>
              Work<span>Mate</span>
            </Link>

            <p className="footer-description">
              WorkMate connects customers with
              skilled local professionals for
              everyday services, repairs,
              maintenance and more.
            </p>

            <div className="social-icons">
              <span><i className="bi bi-facebook"></i></span>
              <span><i className="bi bi-instagram"></i></span>
              <span><i className="bi bi-linkedin"></i></span>
            </div>
          </div>

          <div className="col-lg-3 col-md-6">
            <h5>Explore</h5>

            <Link to="/">Home</Link>
            <Link to="/#services">Our Services</Link>
            <Link to="/#how-it-works">How It Works</Link>
          </div>

          <div className="col-lg-4 col-md-6">
            <h5>Get Started</h5>

            <Link to="/login">Login</Link>
            <Link to="/register">Create Account</Link>
            <Link to="/register">Become a Worker</Link>
          </div>

        </div>

        <div className="footer-bottom">
          <span>
            © {currentYear} WorkMate.
            All rights reserved.
          </span>

          <span>
            Connecting Skills with Opportunities.
          </span>
        </div>

      </div>
    </footer>
  );
}

export default Footer;
