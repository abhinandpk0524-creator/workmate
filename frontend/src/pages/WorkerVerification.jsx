import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import "../styles/Verification.css";

function WorkerVerification() {
    const { user, setUser, logout } = useAuth();
    const navigate = useNavigate();
    const [checking, setChecking] = useState(false);
    const [statusMsg, setStatusMsg] = useState("");
    const [profileData, setProfileData] = useState(null);
    const [showEdit, setShowEdit] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState({ type: "", text: "" });

    // Editable verification details
    const [editForm, setEditForm] = useState({
        service_category: "",
        experience_years: 1,
        hourly_rate: 299,
        address: "",
        service_area: "",
        description: "",
    });

    const isRejected = user?.verification_status === "REJECTED";
    const isApproved = user?.verification_status === "APPROVED";

    const loadProfile = useCallback(async () => {
        try {
            const { data } = await API.get("auth/worker/profile/");
            setProfileData(data);
            setEditForm({
                service_category: data.service_category || "",
                experience_years: data.experience_years || 1,
                hourly_rate: data.hourly_rate || 299,
                address: data.address || "",
                service_area: data.service_area || "",
                description: data.description || "",
            });
        } catch {
            // Profile may be unavailable if backend uses direct alias
        }
    }, []);

    const checkStatus = useCallback(async () => {
        try {
            setChecking(true);
            setStatusMsg("");
            const { data } = await API.get("auth/profile/");
            if (data?.verification_status) {
                const updated = { ...user, ...data };
                setUser(updated);
                localStorage.setItem("user", JSON.stringify(updated));
                if (data.verification_status === "APPROVED") {
                    navigate("/worker/dashboard", { replace: true });
                } else if (data.verification_status === "REJECTED") {
                    setStatusMsg("Application was reviewed and marked as not approved. You can update your credentials and re-submit for review.");
                } else {
                    setStatusMsg("Verification is pending platform administrator review.");
                }
            }
        } catch {
            setStatusMsg("Unable to refresh verification status. Please check your network connection.");
        } finally {
            setChecking(false);
        }
    }, [user, setUser, navigate]);

    useEffect(() => {
        if (user?.verification_status === "APPROVED") {
            navigate("/worker/dashboard", { replace: true });
            return;
        }
        loadProfile();
        const timer = setInterval(() => {
            checkStatus();
        }, 15000);
        return () => clearInterval(timer);
    }, [user?.verification_status, navigate, checkStatus, loadProfile]);

    const handleUpdateCredentials = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback({ type: "", text: "" });

        if (editForm.experience_years < 0) {
            setFeedback({ type: "error", text: "Experience cannot be negative." });
            setSubmitting(false);
            return;
        }

        if (editForm.hourly_rate < 50) {
            setFeedback({ type: "error", text: "Minimum hourly rate is ₹50." });
            setSubmitting(false);
            return;
        }

        try {
            const { data } = await API.patch("auth/worker/profile/", {
                service_category: editForm.service_category,
                experience_years: parseInt(editForm.experience_years, 10) || 0,
                hourly_rate: parseFloat(editForm.hourly_rate) || 299,
                address: editForm.address,
                service_area: editForm.service_area,
                description: editForm.description,
            });
            setProfileData(data);
            setShowEdit(false);
            setFeedback({
                type: "success",
                text: "Verification details updated successfully! Administrator will review your submitted credentials.",
            });
            checkStatus();
        } catch {
            setFeedback({
                type: "error",
                text: "Unable to update credentials. Please try again.",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <div className="verification-page">
            <div className="verification-layout">
                <div className="verification-card">
                    <div className="verification-icon">
                        <i
                            className={`bi ${
                                isApproved
                                    ? "bi-check-circle text-success"
                                    : isRejected
                                    ? "bi-exclamation-octagon text-danger"
                                    : "bi-hourglass-split text-warning"
                            }`}
                        ></i>
                    </div>

                    <h2>
                        {isApproved
                            ? "Verification Approved!"
                            : isRejected
                            ? "Verification Action Required"
                            : "Professional Verification in Progress"}
                    </h2>

                    <p>
                        {isApproved
                            ? "Congratulations! Your worker profile has been approved. Redirecting to your dashboard..."
                            : isRejected
                            ? "Your worker profile was reviewed and requires additional details before approval. Please update your service credentials below and re-submit."
                            : "Thank you for registering with WorkMate. Our administration team is reviewing your professional details to maintain safety and service quality."}
                    </p>

                    <div
                        className={`verification-status ${
                            isApproved
                                ? "approved"
                                : isRejected
                                ? "rejected"
                                : "pending"
                        }`}
                    >
                        <span
                            className={`status-dot ${
                                isApproved
                                    ? "success"
                                    : isRejected
                                    ? "danger"
                                    : ""
                            }`}
                        ></span>
                        {isApproved
                            ? "Status: APPROVED"
                            : isRejected
                            ? "Status: NEEDS REVISION / REJECTED"
                            : "Status: AWAITING ADMIN APPROVAL"}
                    </div>

                    {statusMsg && (
                        <div className="alert alert-info py-2 px-3 small mx-auto mb-3" style={{ maxWidth: 580 }}>
                            <i className="bi bi-info-circle me-1"></i> {statusMsg}
                        </div>
                    )}

                    {feedback.text && (
                        <div
                            className={`alert ${
                                feedback.type === "success"
                                    ? "alert-success"
                                    : "alert-danger"
                            } py-2 px-3 small mx-auto mb-3`}
                            style={{ maxWidth: 580 }}
                        >
                            <i className={`bi ${feedback.type === "success" ? "bi-check-circle" : "bi-exclamation-circle"} me-1`}></i>
                            {feedback.text}
                        </div>
                    )}

                    {/* 4-Step Verification Workflow Stepper */}
                    <div className="verification-stepper">
                        <div className="stepper-step completed">
                            <span className="step-num"><i className="bi bi-check"></i></span>
                            <div className="step-title">1. Account Created</div>
                            <div className="step-desc">Basic contact & profile registered</div>
                        </div>

                        <div className={`stepper-step ${profileData?.service_category ? "completed" : "active"}`}>
                            <span className="step-num">
                                {profileData?.service_category ? <i className="bi bi-check"></i> : "2"}
                            </span>
                            <div className="step-title">2. Details Submitted</div>
                            <div className="step-desc">Trade category, area & experience</div>
                        </div>

                        <div className={`stepper-step ${isRejected ? "rejected" : isApproved ? "completed" : "active"}`}>
                            <span className="step-num">
                                {isApproved ? <i className="bi bi-check"></i> : isRejected ? <i className="bi bi-x"></i> : "3"}
                            </span>
                            <div className="step-title">3. Admin Review</div>
                            <div className="step-desc">
                                {isRejected ? "Action required" : isApproved ? "Review passed" : "Under review"}
                            </div>
                        </div>

                        <div className={`stepper-step ${isApproved ? "completed" : ""}`}>
                            <span className="step-num">4</span>
                            <div className="step-title">4. Go Live</div>
                            <div className="step-desc">Accept jobs & receive bookings</div>
                        </div>
                    </div>

                    {/* Credentials Preview Box */}
                    <div className="credentials-box">
                        <h4>
                            <span><i className="bi bi-card-checklist text-primary me-2"></i>Submitted Worker Credentials</span>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => setShowEdit(!showEdit)}
                            >
                                <i className={`bi ${showEdit ? "bi-x-lg" : "bi-pencil"} me-1`}></i>
                                {showEdit ? "Cancel" : "Edit Details"}
                            </button>
                        </h4>

                        {!showEdit ? (
                            <div className="credentials-grid">
                                <div className="credential-item">
                                    <span>Full Name</span>
                                    <strong>{user?.first_name || ""} {user?.last_name || ""}</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Email Address</span>
                                    <strong>{user?.email || "—"}</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Phone Number</span>
                                    <strong>{user?.phone || "—"}</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Service Trade</span>
                                    <strong>{profileData?.service_category || "General Service"}</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Experience</span>
                                    <strong>{profileData?.experience_years ?? 1} years</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Standard Rate</span>
                                    <strong>₹{profileData?.hourly_rate ?? 299} / hr</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Work Location / City</span>
                                    <strong>{profileData?.address || "Registered City"}</strong>
                                </div>
                                <div className="credential-item">
                                    <span>Service Coverage Area</span>
                                    <strong>{profileData?.service_area || "City Wide"}</strong>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleUpdateCredentials} className="mt-3">
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Service Category</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            value={editForm.service_category}
                                            onChange={(e) => setEditForm({ ...editForm, service_category: e.target.value })}
                                            placeholder="e.g. Electrical, Plumbing, Carpentry"
                                            required
                                        />
                                    </div>

                                    <div className="col-md-3">
                                        <label className="form-label small fw-bold">Experience (Years)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            max="50"
                                            className="form-control"
                                            value={editForm.experience_years}
                                            onChange={(e) => setEditForm({ ...editForm, experience_years: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="col-md-3">
                                        <label className="form-label small fw-bold">Hourly Rate (₹)</label>
                                        <input
                                            type="number"
                                            min="50"
                                            step="10"
                                            className="form-control"
                                            value={editForm.hourly_rate}
                                            onChange={(e) => setEditForm({ ...editForm, hourly_rate: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Primary Work Address / City</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            value={editForm.address}
                                            onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                                            placeholder="Enter your base locality / city"
                                            required
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-bold">Service Area (Neighborhoods / Radius)</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            value={editForm.service_area}
                                            onChange={(e) => setEditForm({ ...editForm, service_area: e.target.value })}
                                            placeholder="e.g. Within 15 km, Downtown, North Zone"
                                        />
                                    </div>

                                    <div className="col-12">
                                        <label className="form-label small fw-bold">Skill Summary & Verification Notes</label>
                                        <textarea
                                            className="form-control"
                                            rows="3"
                                            value={editForm.description}
                                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                            placeholder="Mention your tools, certifications, past projects, or ID verification reference..."
                                        ></textarea>
                                    </div>

                                    <div className="col-12 d-flex justify-content-end gap-2 pt-2">
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-light"
                                            onClick={() => setShowEdit(false)}
                                            disabled={submitting}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn btn-sm btn-primary d-flex align-items-center gap-1"
                                            disabled={submitting}
                                        >
                                            {submitting ? (
                                                <>
                                                    <span className="spinner-border spinner-border-sm"></span>
                                                    Saving…
                                                </>
                                            ) : (
                                                <>
                                                    <i className="bi bi-check2"></i>
                                                    {isRejected ? "Re-Submit for Verification" : "Update Credentials"}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        )}
                    </div>

                    <p className="verification-note mt-3">
                        <i className="bi bi-info-circle-fill text-primary me-2"></i>
                        WorkMate conducts verification checks on all registered service professionals. Once approved, you will automatically gain access to customer booking requests and GPS live dispatch.
                    </p>

                    <div className="d-flex flex-wrap justify-content-center gap-3 mt-4">
                        {!isApproved && (
                            <button
                                type="button"
                                className="wm-btn wm-btn-primary"
                                onClick={checkStatus}
                                disabled={checking}
                            >
                                <i className={`bi ${checking ? "bi-arrow-repeat spin" : "bi-arrow-clockwise"}`}></i>
                                {checking ? "Refreshing Status…" : "Refresh Approval Status"}
                            </button>
                        )}
                        <button
                            type="button"
                            className="wm-btn wm-btn-light"
                            onClick={handleLogout}
                        >
                            <i className="bi bi-box-arrow-right"></i>
                            Sign Out
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default WorkerVerification;
