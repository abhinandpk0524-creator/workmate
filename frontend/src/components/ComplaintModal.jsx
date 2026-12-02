import React, { useState } from 'react';
import { createComplaint } from '../services/customerService';
import '../styles/Complaint.css';

export default function ComplaintModal({ booking, onClose, onSuccess }) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      setError('Please provide a subject and details for your complaint.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await createComplaint(booking.id, {
        subject: subject.trim(),
        description: description.trim(),
      });
      if (onSuccess) onSuccess('Complaint submitted successfully. Platform admin will review it.');
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to submit complaint. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wm-modal-overlay" onClick={onClose}>
      <div className="wm-complaint-modal" onClick={(e) => e.stopPropagation()}>
        <div className="wm-complaint-header">
          <div className="d-flex align-items-center gap-2">
            <div className="complaint-icon-badge">
              <i className="bi bi-exclamation-octagon-fill"></i>
            </div>
            <div>
              <h4 className="mb-0">File a Complaint</h4>
              <small className="text-muted">Booking #{booking?.id} • Worker: {booking?.worker_name || 'Worker'}</small>
            </div>
          </div>
          <button type="button" className="wm-close-btn" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        {error && (
          <div className="alert alert-danger py-2 mx-3 mb-0">
            <i className="bi bi-exclamation-circle me-2"></i>{error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="wm-complaint-form p-4">
          <div className="mb-3">
            <label className="form-label small fw-bold">Issue Subject</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Work quality issue, late arrival, overcharging..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label small fw-bold">Describe the Problem in Detail</label>
            <textarea
              className="form-control"
              rows="4"
              placeholder="Please explain what happened so our platform administrator can resolve it promptly..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            ></textarea>
          </div>

          <div className="d-flex justify-content-end gap-2 pt-2">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger d-flex align-items-center gap-2" disabled={busy}>
              {busy ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status"></span>
                  Submitting…
                </>
              ) : (
                <>
                  <i className="bi bi-send-fill"></i> Submit Complaint
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

