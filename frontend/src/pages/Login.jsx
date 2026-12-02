
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/Auth.css";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const validateField = (name, value) => {
    let err = "";
    if (name === "email") {
      const trimmed = (value || "").trim();
      if (!trimmed) {
        err = "Email address is required.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
        err = "Please enter a valid email format (e.g. name@example.com).";
      }
    } else if (name === "password") {
      if (!value) {
        err = "Password is required.";
      }
    }
    return err;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (touched[name]) {
      const err = validateField(name, value);
      setFieldErrors((prev) => ({ ...prev, [name]: err }));
    }

    setMessage("");
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const err = validateField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setTouched({ email: true, password: true });
    const emailErr = validateField("email", form.email);
    const passErr = validateField("password", form.password);

    if (emailErr || passErr) {
      setFieldErrors({ email: emailErr, password: passErr });
      setMessage(emailErr || passErr);
      return;
    }

    const trimmedEmail = form.email.trim();
    const password = form.password;

    try {
      setLoading(true);
      setMessage("");

      const user = await login(trimmedEmail, password);

      if (user.role === "ADMIN" || user.is_staff) {
        navigate("/admin/dashboard");
      } else if (user.role === "CUSTOMER") {
        navigate("/customer/dashboard");
      } else if (user.role === "WORKER") {
        if (user.verification_status === "APPROVED") {
          navigate("/worker/dashboard");
        } else {
          navigate("/worker/verification");
        }
      }
    } catch (error) {
      const errorData = error.response?.data;

      if (errorData?.detail) {
        setMessage(errorData.detail);
      } else if (!error.response) {
        setMessage("Unable to connect to server. Please check that backend server is running.");
      } else if (errorData && typeof errorData === "object") {
        const first = Object.values(errorData)[0];
        setMessage(Array.isArray(first) ? first[0] : String(first));
      } else {
        setMessage("Login failed. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="minimal-auth">
      <div className="minimal-auth-container">

        {/* LEFT INFORMATION PANEL */}
        <div className="minimal-auth-intro">
          <div className="minimal-auth-tag">
            <i className="bi bi-circle-fill"></i>
            WORKMATE PLATFORM
          </div>

          <h1>
            Welcome back to
            <span> WorkMate.</span>
          </h1>

          <p className="minimal-intro-text">
            Sign in to access your account,
            manage service bookings, and connect
            with skilled local professionals.
          </p>

          <div className="minimal-intro-divider"></div>

          <div className="minimal-intro-feature">
            <span className="minimal-feature-icon">
              <i className="bi bi-check2-circle"></i>
            </span>
            <div>
              <h4>Simple and convenient</h4>
              <p>Manage everything in one place.</p>
            </div>
          </div>

          <div className="minimal-intro-feature">
            <span className="minimal-feature-icon">
              <i className="bi bi-people"></i>
            </span>
            <div>
              <h4>Built for local connections</h4>
              <p>Connect with the right people.</p>
            </div>
          </div>
        </div>

        {/* LOGIN FORM */}
        <div className="minimal-auth-card">

          <div className="minimal-form-header">
            <div className="minimal-form-icon">
              <i className="bi bi-box-arrow-in-right"></i>
            </div>

            <h2>Sign in</h2>

            <p>
              Enter your details to continue
              to your account.
            </p>
          </div>

          <form onSubmit={handleSubmit}>

            <div className="minimal-field">
              <label htmlFor="login-email">
                Email address
              </label>

              <div className={`minimal-input ${touched.email && fieldErrors.email ? "has-error" : touched.email && form.email ? "is-valid" : ""}`}>
                <i className="bi bi-envelope"></i>

                <input
                  id="login-email"
                  type="email"
                  name="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete="email"
                  required
                />
                {touched.email && !fieldErrors.email && form.email && (
                  <i className="bi bi-check-circle-fill text-success"></i>
                )}
              </div>
              {touched.email && fieldErrors.email && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.email}
                </div>
              )}
            </div>

            <div className="minimal-field">
              <label htmlFor="login-password">
                Password
              </label>

              <div className={`minimal-input ${touched.password && fieldErrors.password ? "has-error" : touched.password && form.password ? "is-valid" : ""}`}>
                <i className="bi bi-lock"></i>

                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="minimal-eye"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  <i
                    className={`bi ${
                      showPassword
                        ? "bi-eye-slash"
                        : "bi-eye"
                    }`}
                  ></i>
                </button>
              </div>
              {touched.password && fieldErrors.password && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.password}
                </div>
              )}
            </div>

            <div className="minimal-form-options">
              <label className="minimal-checkbox">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) =>
                    setRemember(e.target.checked)
                  }
                />
                Remember me
              </label>
            </div>

            {message && (
              <div
                className="minimal-form-message"
                role="alert"
              >
                <i className="bi bi-exclamation-circle"></i>
                {message}
              </div>
            )}

            <button
              type="submit"
              className="minimal-submit-btn"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}

              {!loading && (
                <i className="bi bi-arrow-right"></i>
              )}
            </button>
          </form>

          <p className="minimal-switch-text">
            Don't have an account?{" "}
            <Link to="/register">
              Create account
            </Link>
          </p>

          <Link to="/" className="minimal-back-link">
            <i className="bi bi-arrow-left"></i>
            Back to home
          </Link>

        </div>
      </div>
    </main>
  );
}

export default Login;
