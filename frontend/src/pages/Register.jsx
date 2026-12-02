
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import "../styles/Auth.css";

const DEFAULT_SERVICES = [
  "Electrical",
  "Plumbing",
  "Carpentry",
  "Painting",
  "Cleaning",
  "AC Repair",
  "Construction",
  "Vehicle Repair",
  "Gardening",
  "Moving",
];

function Register() {
  const [serviceList, setServiceList] = useState(DEFAULT_SERVICES);
  const [form, setForm] = useState({
    role: "customer",
    name: "",
    email: "",
    phone: "",
    service: "",
    location: "",
    password: "",
    confirmPassword: "",
  });

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    API.get("services/")
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setServiceList(res.data.map((s) => s.name));
        }
      })
      .catch(() => {});
  }, []);

  // Compute password strength score (0 to 4)
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: "Enter password", className: "" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) return { score: 1, label: "Weak (add letters/numbers)", className: "text-weak" };
    if (score === 2) return { score: 2, label: "Fair (mix numbers & symbols)", className: "text-fair" };
    if (score === 3) return { score: 3, label: "Good", className: "text-good" };
    return { score: 4, label: "Strong & secure", className: "text-strong" };
  };

  const validateField = (name, value, currentForm = form) => {
    let error = "";
    const val = (value !== undefined ? value : currentForm[name]) || "";

    switch (name) {
      case "name":
        if (!val.trim()) {
          error = "Full name is required.";
        } else if (val.trim().length < 2) {
          error = "Name must be at least 2 characters.";
        } else if (!/^[a-zA-Z\s.'-]+$/.test(val.trim())) {
          error = "Name can only contain letters and spaces.";
        }
        break;

      case "email":
        if (!val.trim()) {
          error = "Email address is required.";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim())) {
          error = "Please enter a valid email address (e.g. name@domain.com).";
        }
        break;

      case "phone":
        if (!val.trim()) {
          error = "Phone number is required.";
        } else if (!/^[0-9]{10}$/.test(val.trim())) {
          error = "Please enter a valid 10-digit mobile number.";
        }
        break;

      case "service":
        if (currentForm.role === "worker" && !val) {
          error = "Please select a service specialization.";
        }
        break;

      case "location":
        if (currentForm.role === "worker" && (!val.trim() || val.trim().length < 3)) {
          error = "Please specify your work city or service location (min 3 chars).";
        }
        break;

      case "password":
        if (!val) {
          error = "Password is required.";
        } else if (val.length < 8) {
          error = "Password must be at least 8 characters long.";
        } else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(val)) {
          error = "Password must include both letters and numbers.";
        }
        break;

      case "confirmPassword":
        if (!val) {
          error = "Please confirm your password.";
        } else if (val !== currentForm.password) {
          error = "Passwords do not match.";
        }
        break;

      default:
        break;
    }
    return error;
  };

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    const updated = {
      ...form,
      [name]: value,
    };
    setForm(updated);

    if (touched[name]) {
      const err = validateField(name, value, updated);
      setFieldErrors((prev) => ({ ...prev, [name]: err }));
    }

    if (name === "password" && touched.confirmPassword) {
      const confirmErr = validateField("confirmPassword", form.confirmPassword, updated);
      setFieldErrors((prev) => ({ ...prev, confirmPassword: confirmErr }));
    }

    setMessage("");
    setMessageType("");
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const err = validateField(name, value, form);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  };

  // Change account type
  const changeRole = (role) => {
    const updated = {
      ...form,
      role,
      service: "",
      location: "",
    };
    setForm(updated);
    setFieldErrors((prev) => ({ ...prev, service: "", location: "" }));
    setMessage("");
    setMessageType("");
  };

  // Submit registration form
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Mark all relevant fields as touched
    const allTouched = {
      name: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
      service: form.role === "worker",
      location: form.role === "worker",
    };
    setTouched(allTouched);

    // Validate all fields
    const errors = {};
    Object.keys(allTouched).forEach((field) => {
      if (allTouched[field]) {
        const err = validateField(field, form[field], form);
        if (err) errors[field] = err;
      }
    });

    if (!accepted) {
      errors.terms = "Please accept the registration terms and conditions to proceed.";
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstErrorMessage = Object.values(errors)[0];
      setMessage(firstErrorMessage);
      setMessageType("error");
      return;
    }

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedPhone = form.phone.trim();
    const trimmedPassword = form.password;
    const trimmedLocation = form.location.trim();

    // Split full name into first and last name
    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(" ") || "";

    // Prepare Django API payload
    const payload = {
      first_name: firstName,
      last_name: lastName,
      email: trimmedEmail.toLowerCase(),
      phone: trimmedPhone,
      role: form.role.toUpperCase(),
      password: trimmedPassword,
    };

    if (form.role === "worker") {
      payload.service = form.service;
      payload.location = trimmedLocation;
    }

    try {
      setLoading(true);
      setMessage("");
      setMessageType("");

      // Send registration request to Django API
      await API.post("auth/register/", payload);

      if (form.role === "worker") {
        setMessage(
          "Registration successful! Your worker account has been created and is pending admin verification. You can now sign in."
        );
      } else {
        setMessage(
          "Registration successful! Your customer account has been created. You can now sign in."
        );
      }

      setMessageType("success");

      // Reset form on success
      setForm({
        role: "customer",
        name: "",
        email: "",
        phone: "",
        service: "",
        location: "",
        password: "",
        confirmPassword: "",
      });

      setTouched({});
      setFieldErrors({});
      setAccepted(false);
      setShowPassword(false);
      setShowConfirm(false);
    } catch (error) {
      const errorData = error.response?.data;

      if (!error.response) {
        setMessage("Unable to connect to the server. Please check your internet connection.");
      } else if (errorData?.email) {
        const emailErr = Array.isArray(errorData.email) ? errorData.email[0] : errorData.email;
        setMessage(emailErr);
        setFieldErrors((prev) => ({ ...prev, email: emailErr }));
      } else if (errorData?.phone) {
        const phoneErr = Array.isArray(errorData.phone) ? errorData.phone[0] : errorData.phone;
        setMessage(phoneErr);
        setFieldErrors((prev) => ({ ...prev, phone: phoneErr }));
      } else if (errorData?.service) {
        const srvErr = Array.isArray(errorData.service) ? errorData.service[0] : errorData.service;
        setMessage(srvErr);
        setFieldErrors((prev) => ({ ...prev, service: srvErr }));
      } else if (errorData?.location) {
        const locErr = Array.isArray(errorData.location) ? errorData.location[0] : errorData.location;
        setMessage(locErr);
        setFieldErrors((prev) => ({ ...prev, location: locErr }));
      } else if (errorData?.detail) {
        setMessage(errorData.detail);
      } else if (errorData && typeof errorData === "object") {
        const firstError = Object.values(errorData)[0];
        setMessage(Array.isArray(firstError) ? firstError[0] : String(firstError));
      } else {
        setMessage("Registration failed. Please check your details and try again.");
      }

      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="minimal-auth minimal-register">
      <div className="minimal-auth-container">

        {/* LEFT INFORMATION PANEL */}
        <div className="minimal-auth-intro">

          <div className="minimal-auth-tag">
            <i className="bi bi-circle-fill"></i>
            JOIN WORKMATE
          </div>

          <h1>
            Let's get
            <span> started.</span>
          </h1>

          <p className="minimal-intro-text">
            Create your WorkMate account to find
            reliable services or grow your
            opportunities as a skilled professional.
          </p>

          <div className="minimal-intro-divider"></div>

          <div className="minimal-intro-feature">
            <span className="minimal-feature-icon">
              <i className="bi bi-person"></i>
            </span>

            <div>
              <h4>For Customers</h4>
              <p>
                Find and book local service providers.
              </p>
            </div>
          </div>

          <div className="minimal-intro-feature">
            <span className="minimal-feature-icon">
              <i className="bi bi-tools"></i>
            </span>

            <div>
              <h4>For Workers</h4>
              <p>
                Offer your skills and connect with customers.
              </p>
            </div>
          </div>

        </div>

        {/* REGISTRATION FORM */}
        <div className="minimal-auth-card minimal-register-card">

          <div className="minimal-form-header">

            <div className="minimal-form-icon">
              <i className="bi bi-person-plus"></i>
            </div>

            <h2>Create an account</h2>

            <p>
              Fill in your information to join WorkMate.
            </p>

          </div>

          <form onSubmit={handleSubmit}>

            {/* ACCOUNT TYPE */}
            <div className="minimal-field">

              <label>Account type</label>

              <div className="minimal-role-selector">

                <button
                  type="button"
                  className={`minimal-role-option ${
                    form.role === "customer" ? "active" : ""
                  }`}
                  aria-pressed={form.role === "customer"}
                  onClick={() => changeRole("customer")}
                >
                  <i className="bi bi-person"></i>
                  <span>Customer</span>
                  <small>Book services</small>
                </button>

                <button
                  type="button"
                  className={`minimal-role-option ${
                    form.role === "worker" ? "active" : ""
                  }`}
                  aria-pressed={form.role === "worker"}
                  onClick={() => changeRole("worker")}
                >
                  <i className="bi bi-tools"></i>
                  <span>Worker</span>
                  <small>Provide services</small>
                </button>

              </div>
            </div>

            {/* FULL NAME */}
            <div className="minimal-field">
              <label htmlFor="reg-name">
                Full name <span className="text-danger">*</span>
              </label>

              <div className={`minimal-input ${touched.name && fieldErrors.name ? "has-error" : touched.name && form.name ? "is-valid" : ""}`}>
                <i className="bi bi-person"></i>

                <input
                  id="reg-name"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={form.name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete="name"
                  required
                />
                {touched.name && !fieldErrors.name && form.name && (
                  <i className="bi bi-check-circle-fill text-success"></i>
                )}
              </div>
              {touched.name && fieldErrors.name && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.name}
                </div>
              )}
            </div>

            {/* EMAIL */}
            <div className="minimal-field">
              <label htmlFor="reg-email">
                Email address <span className="text-danger">*</span>
              </label>

              <div className={`minimal-input ${touched.email && fieldErrors.email ? "has-error" : touched.email && form.email ? "is-valid" : ""}`}>
                <i className="bi bi-envelope"></i>

                <input
                  id="reg-email"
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

            {/* PHONE */}
            <div className="minimal-field">
              <label htmlFor="reg-phone">
                Phone number <span className="text-danger">*</span>
              </label>

              <div className={`minimal-input ${touched.phone && fieldErrors.phone ? "has-error" : touched.phone && form.phone ? "is-valid" : ""}`}>
                <i className="bi bi-telephone"></i>

                <input
                  id="reg-phone"
                  type="tel"
                  name="phone"
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  maxLength={10}
                  pattern="[0-9]{10}"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                />
                {touched.phone && !fieldErrors.phone && form.phone && (
                  <i className="bi bi-check-circle-fill text-success"></i>
                )}
              </div>
              {touched.phone && fieldErrors.phone && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.phone}
                </div>
              )}
            </div>

            {/* WORKER DETAILS */}
            {form.role === "worker" && (
              <div className="minimal-worker-section">
                <h4>
                  <i className="bi bi-briefcase"></i>
                  Professional details
                </h4>

                {/* SERVICE CATEGORY */}
                <div className="minimal-field">
                  <label htmlFor="reg-service">
                    Service category <span className="text-danger">*</span>
                  </label>

                  <div className={`minimal-input ${touched.service && fieldErrors.service ? "has-error" : touched.service && form.service ? "is-valid" : ""}`}>
                    <i className="bi bi-grid"></i>

                    <select
                      id="reg-service"
                      name="service"
                      value={form.service}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      required
                    >
                      <option value="">Select your service</option>
                      {serviceList.map((service) => (
                        <option key={service} value={service}>
                          {service}
                        </option>
                      ))}
                    </select>
                  </div>
                  {touched.service && fieldErrors.service && (
                    <div className="minimal-field-error">
                      <i className="bi bi-exclamation-circle-fill"></i>
                      {fieldErrors.service}
                    </div>
                  )}
                </div>

                {/* WORK LOCATION */}
                <div className="minimal-field">
                  <label htmlFor="reg-location">
                    Work location / City <span className="text-danger">*</span>
                  </label>

                  <div className={`minimal-input ${touched.location && fieldErrors.location ? "has-error" : touched.location && form.location ? "is-valid" : ""}`}>
                    <i className="bi bi-geo-alt"></i>

                    <input
                      id="reg-location"
                      type="text"
                      name="location"
                      placeholder="e.g. Mumbai, Bangalore, Delhi NCR..."
                      value={form.location}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      required
                    />
                  </div>
                  {touched.location && fieldErrors.location && (
                    <div className="minimal-field-error">
                      <i className="bi bi-exclamation-circle-fill"></i>
                      {fieldErrors.location}
                    </div>
                  )}
                </div>

                <p className="minimal-intro-text">
                  <i className="bi bi-shield-check text-primary me-1"></i>
                  Worker accounts undergo verification before going live.
                </p>
              </div>
            )}

            {/* PASSWORD */}
            <div className="minimal-field">
              <label htmlFor="reg-password">
                Password <span className="text-danger">*</span>
              </label>

              <div className={`minimal-input ${touched.password && fieldErrors.password ? "has-error" : touched.password && form.password ? "is-valid" : ""}`}>
                <i className="bi bi-lock"></i>

                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Minimum 8 characters"
                  value={form.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="minimal-eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`}></i>
                </button>
              </div>

              {/* Password Strength Meter */}
              {form.password && (
                <div className="pwd-strength-container">
                  {(() => {
                    const strength = getPasswordStrength(form.password);
                    return (
                      <>
                        <div className="pwd-strength-bars">
                          <div className={`pwd-bar ${strength.score >= 1 ? "active-weak" : ""}`}></div>
                          <div className={`pwd-bar ${strength.score >= 2 ? "active-fair" : ""}`}></div>
                          <div className={`pwd-bar ${strength.score >= 3 ? "active-good" : ""}`}></div>
                          <div className={`pwd-bar ${strength.score >= 4 ? "active-strong" : ""}`}></div>
                        </div>
                        <div className="pwd-label">
                          <span>Password Strength:</span>
                          <span className={strength.className}>{strength.label}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {touched.password && fieldErrors.password && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.password}
                </div>
              )}
            </div>

            {/* CONFIRM PASSWORD */}
            <div className="minimal-field">
              <label htmlFor="reg-confirm">
                Confirm password <span className="text-danger">*</span>
              </label>

              <div className={`minimal-input ${touched.confirmPassword && fieldErrors.confirmPassword ? "has-error" : touched.confirmPassword && form.confirmPassword ? "is-valid" : ""}`}>
                <i className="bi bi-shield-lock"></i>

                <input
                  id="reg-confirm"
                  type={showConfirm ? "text" : "password"}
                  name="confirmPassword"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="minimal-eye"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  <i className={`bi ${showConfirm ? "bi-eye-slash" : "bi-eye"}`}></i>
                </button>
              </div>
              {touched.confirmPassword && fieldErrors.confirmPassword && (
                <div className="minimal-field-error">
                  <i className="bi bi-exclamation-circle-fill"></i>
                  {fieldErrors.confirmPassword}
                </div>
              )}
            </div>

            {/* TERMS */}
            <label className="minimal-checkbox minimal-terms">

              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) =>
                  setAccepted(e.target.checked)
                }
                required
              />

              <span>
                I agree to the registration terms
                and privacy policy.
              </span>

            </label>

            {/* SUCCESS / ERROR MESSAGE */}
            {message && (

              <div
                className="minimal-form-message"
                role="status"
                style={{
                  color:
                    messageType === "success"
                      ? "#198754"
                      : "#dc3545",
                }}
              >
                <i
                  className={`bi ${
                    messageType === "success"
                      ? "bi-check-circle"
                      : "bi-exclamation-circle"
                  }`}
                ></i>

                {message}

              </div>

            )}

            {/* SUBMIT BUTTON */}
            <button
              type="submit"
              className="minimal-submit-btn"
              disabled={loading}
            >
              {loading
                ? "Creating account..."
                : `Create ${
                    form.role === "worker"
                      ? "Worker"
                      : "Customer"
                  } Account`
              }

              {!loading && (
                <i className="bi bi-arrow-right"></i>
              )}

            </button>

          </form>

          {/* LOGIN LINK */}
          <p className="minimal-switch-text">
            Already have an account?{" "}
            <Link to="/login">
              Sign in
            </Link>
          </p>

          {/* HOME LINK */}
          <Link to="/" className="minimal-back-link">
            <i className="bi bi-arrow-left"></i>
            Back to home
          </Link>

        </div>

      </div>
    </main>
  );
}

export default Register;
