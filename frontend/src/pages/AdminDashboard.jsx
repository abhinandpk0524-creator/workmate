import React, { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { errorMessage } from '../services/api';
import {
  getAdminStats,
  getAdminWorkers,
  verifyWorker,
  getAdminUsers,
  updateUserStatus,
  getAdminBookings,
  cancelAdminBooking,
  getAdminReviews,
  getAdminServices,
  addAdminService,
  updateAdminService,
  deleteAdminService,
  getAdminComplaints,
  resolveAdminComplaint,
} from '../services/adminService';
import '../styles/Dashboard.css';

const Status = ({ value }) => (
  <span className={`wm-status ${String(value || '').toLowerCase()}`}>
    {String(value || '—').replaceAll('_', ' ')}
  </span>
);

export default function AdminDashboard() {
  const [page, setPage] = useState('overview');
  const [stats, setStats] = useState({});
  const [workers, setWorkers] = useState([]);
  const [users, setUsers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [complaints, setComplaints] = useState([]);

  const [filter, setFilter] = useState('PENDING');
  const [bookingFilter, setBookingFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add Service Form State
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceDesc, setNewServiceDesc] = useState('');
  const [showAddService, setShowAddService] = useState(false);

  const loadStats = async () => setStats(await getAdminStats());

  const loadWorkers = async (status = filter) => {
    const d = await getAdminWorkers(status);
    setWorkers(Array.isArray(d) ? d : d.workers || []);
  };

  const loadUsers = async () => {
    const d = await getAdminUsers();
    setUsers(Array.isArray(d) ? d : d.users || []);
  };

  const loadBookings = async (status = bookingFilter) => {
    const d = await getAdminBookings(status);
    setBookings(Array.isArray(d) ? d : d.bookings || []);
  };

  const loadServices = async () => {
    const d = await getAdminServices();
    setServices(Array.isArray(d) ? d : []);
  };

  const loadReviews = async () => {
    const d = await getAdminReviews();
    setReviews(Array.isArray(d) ? d : []);
  };

  const loadComplaints = async () => {
    const d = await getAdminComplaints();
    setComplaints(Array.isArray(d) ? d : d.complaints || []);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getAdminStats();
        if (mounted) setStats(data);
      } catch (e) {
        if (mounted) setError(errorMessage(e, 'Admin dashboard API unavailable.'));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const navigate = async (id) => {
    setPage(id);
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (id === 'workers') await loadWorkers();
      if (id === 'users') await loadUsers();
      if (id === 'bookings') await loadBookings();
      if (id === 'services') await loadServices();
      if (id === 'reviews') await loadReviews();
      if (id === 'complaints') await loadComplaints();
      if (id === 'overview') await loadStats();
    } catch (e) {
      setError(errorMessage(e, 'Unable to load admin data.'));
    } finally {
      setBusy(false);
    }
  };

  const handleResolveComplaint = async (id, status, notes = '') => {
    setBusy(true);
    try {
      await resolveAdminComplaint(id, { status, admin_notes: notes });
      await loadComplaints();
      setNotice(`Complaint #${id} ${status.toLowerCase()} successfully.`);
    } catch (e) {
      setError(errorMessage(e, 'Unable to update complaint status.'));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (id, statusAction) => {
    setBusy(true);
    try {
      await verifyWorker(id, statusAction);
      await loadWorkers();
      await loadStats();
      setNotice(`Worker ${statusAction.toLowerCase()} successfully.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleUser = async (u) => {
    setBusy(true);
    try {
      await updateUserStatus(u.id, !u.is_active);
      await loadUsers();
      setNotice(`Account ${u.is_active ? 'deactivated' : 'activated'} successfully.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = async (id) => {
    if (!window.confirm(`Cancel booking #${id}?`)) return;
    setBusy(true);
    try {
      await cancelAdminBooking(id);
      await loadBookings();
      setNotice(`Booking #${id} was cancelled by admin.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;
    setBusy(true);
    try {
      await addAdminService({ name: newServiceName.trim(), description: newServiceDesc.trim(), is_active: true });
      setNewServiceName('');
      setNewServiceDesc('');
      setShowAddService(false);
      await loadServices();
      setNotice('Service category added successfully.');
    } catch (e) {
      setError(errorMessage(e, 'Unable to add service category.'));
    } finally {
      setBusy(false);
    }
  };

  const toggleServiceActive = async (s) => {
    setBusy(true);
    try {
      await updateAdminService(s.id, { is_active: !s.is_active });
      await loadServices();
      setNotice(`Service category marked ${s.is_active ? 'inactive' : 'active'}.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteService = async (s) => {
    if (!window.confirm(`Delete service category "${s.name}"?`)) return;
    setBusy(true);
    try {
      await deleteAdminService(s.id);
      await loadServices();
      setNotice(`Service category "${s.name}" deleted.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const title = {
    overview: 'Admin Overview',
    workers: 'Worker Verification & Management',
    users: 'Platform Users',
    bookings: 'All Bookings',
    services: 'Service Category Management',
    complaints: 'Customer Complaints & Grievance Redressal',
    reviews: 'Customer Reviews & Feedback',
  }[page] || 'Administration';

  return (
    <DashboardLayout role="ADMIN" activePage={page} onPageChange={navigate}>
      <div className="wm-dashboard">
        <div className="wm-page-title">
          <div>
            <p className="wm-eyebrow">WORKMATE SYSTEM ADMINISTRATION</p>
            <h1>{title}</h1>
            <p>Monitor platform statistics, verify service workers, and manage accounts.</p>
          </div>
          <button className="wm-btn wm-btn-light" onClick={() => navigate(page)} disabled={busy}>
            <i className="bi bi-arrow-clockwise" /> Refresh
          </button>
        </div>

        {error && <div className="wm-alert error">{error}</div>}
        {notice && <div className="wm-alert success">{notice}</div>}

        {page === 'overview' && (
          <>
            <div className="wm-stat-grid">
              <Stat label="Total Users" value={stats.total_users ?? '—'} icon="people" />
              <Stat label="Total Workers" value={stats.total_workers ?? '—'} icon="person-workspace" />
              <Stat
                label="Pending Verification"
                value={stats.pending_workers ?? '—'}
                icon="person-check"
                badge={stats.pending_workers > 0 ? 'Action Needed' : null}
              />
              <Stat label="Approved Workers" value={stats.approved_workers ?? '—'} icon="shield-check" />
              <Stat label="Total Bookings" value={stats.total_bookings ?? '—'} icon="calendar-check" />
              <Stat label="Active Bookings" value={stats.active_bookings ?? '—'} icon="hourglass-split" />
            </div>

            <section className="wm-panel">
              <h3>Administration Quick Links</h3>
              <div className="wm-admin-shortcuts">
                <button onClick={() => navigate('workers')}>
                  <i className="bi bi-person-check" /> Review Pending Workers ({stats.pending_workers || 0})
                </button>
                <button onClick={() => navigate('users')}>
                  <i className="bi bi-people" /> Manage User Accounts
                </button>
                <button onClick={() => navigate('bookings')}>
                  <i className="bi bi-calendar-check" /> Monitor Bookings
                </button>
                <button onClick={() => navigate('services')}>
                  <i className="bi bi-tools" /> Manage Service Categories
                </button>
                <button onClick={() => navigate('complaints')}>
                  <i className="bi bi-exclamation-octagon text-danger" /> Complaints & Issues
                </button>
                <button onClick={() => navigate('reviews')}>
                  <i className="bi bi-star" /> View Reviews & Ratings
                </button>
              </div>
            </section>
          </>
        )}

        {page === 'workers' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>Worker Registrations</h3>
              <select
                value={filter}
                onChange={async (e) => {
                  setFilter(e.target.value);
                  setBusy(true);
                  try {
                    await loadWorkers(e.target.value);
                  } catch (err) {
                    setError(errorMessage(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <option value="PENDING">Pending Approval</option>
                <option value="APPROVED">Approved Workers</option>
                <option value="REJECTED">Rejected Workers</option>
                <option value="">All Workers</option>
              </select>
            </div>
            {workers.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Worker</th>
                      <th>Phone</th>
                      <th>Service</th>
                      <th>Experience</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workers.map((w) => (
                      <tr key={w.id}>
                        <td>
                          <strong>{w.name || w.email || `Worker #${w.id}`}</strong>
                          <br />
                          <small className="text-muted">{w.email}</small>
                        </td>
                        <td>{w.phone || '—'}</td>
                        <td>{w.service_category || '—'}</td>
                        <td>{w.experience_years ? `${w.experience_years} yrs` : '0 yrs'}</td>
                        <td>{w.address || '—'}</td>
                        <td>
                          <Status value={w.verification_status} />
                        </td>
                        <td className="wm-row-actions">
                          {w.verification_status !== 'APPROVED' && (
                            <button
                              className="wm-btn wm-btn-primary"
                              disabled={busy}
                              onClick={() => verify(w.id, 'APPROVED')}
                            >
                              Approve
                            </button>
                          )}
                          {w.verification_status !== 'REJECTED' && (
                            <button
                              className="wm-btn wm-btn-danger"
                              disabled={busy}
                              onClick={() => verify(w.id, 'REJECTED')}
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No workers found matching this filter." />
            )}
          </section>
        )}

        {page === 'users' && (
          <section className="wm-panel">
            <h3>Registered Platform Users</h3>
            {users.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Phone</th>
                      <th>Role</th>
                      <th>Account Status</th>
                      <th>Joined</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{[u.first_name, u.last_name].filter(Boolean).join(' ') || u.email}</strong>
                          <br />
                          <small className="text-muted">{u.email}</small>
                        </td>
                        <td>{u.phone || '—'}</td>
                        <td>
                          <span className="badge bg-secondary">{u.role}</span>
                        </td>
                        <td>
                          <Status value={u.is_active ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td>{u.date_joined ? new Date(u.date_joined).toLocaleDateString() : '—'}</td>
                        <td>
                          <button
                            className={`wm-btn ${u.is_active ? 'wm-btn-danger' : 'wm-btn-primary'}`}
                            disabled={busy}
                            onClick={() => toggleUser(u)}
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No users available." />
            )}
          </section>
        )}

        {page === 'bookings' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>All Platform Bookings</h3>
              <select
                value={bookingFilter}
                onChange={async (e) => {
                  setBookingFilter(e.target.value);
                  setBusy(true);
                  try {
                    await loadBookings(e.target.value);
                  } catch (err) {
                    setError(errorMessage(err));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            {bookings.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Customer</th>
                      <th>Worker</th>
                      <th>Service</th>
                      <th>Service Address</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td>#{b.id}</td>
                        <td>
                          <strong>{b.customer}</strong>
                          <br />
                          <small className="text-muted">{b.customer_email}</small>
                        </td>
                        <td>
                          <strong>{b.worker}</strong>
                          <br />
                          <small className="text-muted">{b.worker_email}</small>
                        </td>
                        <td>{b.service_category}</td>
                        <td>{b.service_address}</td>
                        <td>
                          <span className="badge bg-light text-dark border">₹{b.amount || 299}</span>
                          <br />
                          <small className={b.payment_status === 'PAID' ? 'text-success fw-bold' : 'text-muted'}>
                            {b.payment_method === 'COD' ? 'COD' : 'Online'} ({b.payment_status || 'PENDING'})
                          </small>
                        </td>
                        <td>
                          <Status value={b.status} />
                        </td>
                        <td>{b.created_at ? new Date(b.created_at).toLocaleDateString() : '—'}</td>
                        <td>
                          {['PENDING', 'ACCEPTED'].includes(b.status) && (
                            <button
                              className="wm-btn wm-btn-danger"
                              onClick={() => cancelBooking(b.id)}
                              disabled={busy}
                            >
                              Admin Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No bookings found." />
            )}
          </section>
        )}

        {page === 'services' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>Service Categories</h3>
              <button
                className="wm-btn wm-btn-primary"
                onClick={() => setShowAddService(!showAddService)}
              >
                <i className="bi bi-plus-circle" /> {showAddService ? 'Cancel' : 'Add New Category'}
              </button>
            </div>

            {showAddService && (
              <form className="p-3 mb-4 border rounded bg-light" onSubmit={handleAddService}>
                <h4>Add Service Category</h4>
                <div className="mb-3">
                  <label className="form-label">Category Name</label>
                  <input
                    className="form-control"
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    placeholder="e.g. Appliance Repair, Roofing, Landscaping..."
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">Description (optional)</label>
                  <textarea
                    className="form-control"
                    rows="2"
                    value={newServiceDesc}
                    onChange={(e) => setNewServiceDesc(e.target.value)}
                    placeholder="Brief description of services in this category..."
                  />
                </div>
                <button className="wm-btn wm-btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Category'}
                </button>
              </form>
            )}

            {services.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Category Name</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                        </td>
                        <td>{s.description || '—'}</td>
                        <td>
                          <Status value={s.is_active ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="wm-row-actions">
                          <button
                            className={`wm-btn ${s.is_active ? 'wm-btn-danger' : 'wm-btn-primary'}`}
                            onClick={() => toggleServiceActive(s)}
                            disabled={busy}
                          >
                            {s.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            className="wm-btn wm-btn-light"
                            onClick={() => handleDeleteService(s)}
                            disabled={busy}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No service categories configured." />
            )}
          </section>
        )}

        {page === 'complaints' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>Customer Complaints & Grievance Redressal</h3>
              <span className="badge bg-primary fs-6">{complaints.length} Records</span>
            </div>
            {complaints.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Booking</th>
                      <th>Customer</th>
                      <th>Worker</th>
                      <th>Subject & Description</th>
                      <th>Status</th>
                      <th>Submitted</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {complaints.map((c) => (
                      <tr key={c.id}>
                        <td>#{c.id}</td>
                        <td>
                          <strong>#{c.booking}</strong>
                          <br />
                          <small className="text-muted">{c.service_category}</small>
                        </td>
                        <td>
                          <strong>{c.customer_name}</strong>
                          <br />
                          <small className="text-muted">{c.customer_email}</small>
                        </td>
                        <td>
                          <strong>{c.worker_name}</strong>
                          <br />
                          <small className="text-muted">{c.worker_email}</small>
                        </td>
                        <td style={{ maxWidth: '280px' }}>
                          <strong className="text-dark d-block">{c.subject}</strong>
                          <p className="small text-muted mb-1">{c.description}</p>
                          {c.admin_notes && (
                            <div className="p-1 bg-light border rounded small text-success">
                              <i className="bi bi-info-circle me-1"></i><strong>Admin Note:</strong> {c.admin_notes}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${c.status === 'RESOLVED' ? 'bg-success' : c.status === 'DISMISSED' ? 'bg-secondary' : 'bg-warning text-dark'}`}>
                            {c.status}
                          </span>
                        </td>
                        <td>{c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}</td>
                        <td>
                          {c.status === 'OPEN' ? (
                            <div className="d-flex flex-column gap-1">
                              <button
                                className="wm-btn wm-btn-primary py-1 px-2"
                                disabled={busy}
                                onClick={() => {
                                  const notes = prompt('Enter resolution remarks / notes for customer:', 'Issue reviewed with service worker and resolved.');
                                  if (notes !== null) handleResolveComplaint(c.id, 'RESOLVED', notes);
                                }}
                              >
                                <i className="bi bi-check-circle me-1"></i>Resolve
                              </button>
                              <button
                                className="wm-btn wm-btn-light py-1 px-2 border"
                                disabled={busy}
                                onClick={() => {
                                  const notes = prompt('Enter reason for dismissal:', 'Reviewed and dismissed.');
                                  if (notes !== null) handleResolveComplaint(c.id, 'DISMISSED', notes);
                                }}
                              >
                                Dismiss
                              </button>
                            </div>
                          ) : (
                            <small className="text-muted">
                              <i className="bi bi-shield-check text-success me-1"></i>Closed
                            </small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No complaints filed on the platform. All customers are satisfied!" />
            )}
          </section>
        )}

        {page === 'reviews' && (
          <section className="wm-panel">
            <h3>Customer Reviews and Feedback</h3>
            {reviews.length ? (
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Customer</th>
                      <th>Worker</th>
                      <th>Service</th>
                      <th>Rating</th>
                      <th>Feedback / Comments</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((r) => (
                      <tr key={r.id}>
                        <td>#{r.booking_id}</td>
                        <td>
                          <strong>{r.customer}</strong>
                          <br />
                          <small className="text-muted">{r.customer_email}</small>
                        </td>
                        <td>
                          <strong>{r.worker}</strong>
                          <br />
                          <small className="text-muted">{r.worker_email}</small>
                        </td>
                        <td>{r.service_category}</td>
                        <td>
                          <span className="text-warning fw-bold">{'★'.repeat(r.rating)}</span> ({r.rating} / 5)
                        </td>
                        <td>{r.comment || '—'}</td>
                        <td>{r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="No reviews submitted yet." />
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}

function Stat({ label, value, icon, badge }) {
  return (
    <div className="wm-stat">
      <span>
        {label} {badge && <span className="badge bg-warning text-dark ms-1">{badge}</span>}
      </span>
      <strong>{value}</strong>
      <i className={`bi bi-${icon}`} />
    </div>
  );
}

function Empty({ text }) {
  return (
    <div className="wm-empty">
      <i className="bi bi-inbox" />
      <p>{text}</p>
    </div>
  );
}
