import React, { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../services/api';
import {
  getWorkerProfile,
  getWorkerBookings,
  updateWorkerLocation,
  updateWorkerAvailability,
  respondToBooking,
  startWorkerJourney,
  startWorkerJob,
  completeWorkerJob,
  cancelWorkerBooking,
  updateWorkerProfile,
  getMyReviews,
  getWorkerEarnings,
  getCategories,
} from '../services/workerService';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/customerService';
import LiveTrackingModal from '../components/LiveTrackingModal';
import '../styles/Dashboard.css';

const DEFAULT_CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Carpentry',
  'Painting',
  'Cleaning',
  'AC Repair',
  'Construction',
  'Vehicle Repair',
  'Gardening',
  'Moving',
];

const Status = ({ value }) => (
  <span className={`wm-status ${String(value).toLowerCase()}`}>
    {String(value).replaceAll('_', ' ')}
  </span>
);

export default function WorkerDashboard() {
  const { user } = useAuth();
  const [page, setPage] = useState('overview');
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [earnings, setEarnings] = useState({
    total_earnings: 0,
    total_completed_jobs: 0,
    completed_bookings: 0,
    cash_earnings: 0,
    online_earnings: 0,
    pending_amount: 0,
    today_earnings: 0,
    today_jobs: 0,
    today_online: 0,
    today_cash: 0,
    daily_breakdown: [],
    recent_completed_jobs: [],
  });
  const [trackingBooking, setTrackingBooking] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [reviewsData, setReviewsData] = useState({ reviews: [], average_rating: null, total_reviews: 0 });
  const [requestTab, setRequestTab] = useState('active');
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    service_category: '',
    experience_years: 0,
    hourly_rate: 299,
    service_area: '',
    description: '',
    address: '',
  });

  const load = async () => {
    const [p, b, earn] = await Promise.all([
      getWorkerProfile(),
      getWorkerBookings(),
      getWorkerEarnings().catch(() => ({ total_earnings: 0, completed_bookings: 0 })),
    ]);
    setProfile(p);
    setForm({
      first_name: p.first_name || '',
      last_name: p.last_name || '',
      phone: p.phone || '',
      service_category: p.service_category || '',
      experience_years: p.experience_years || 0,
      hourly_rate: p.hourly_rate || 299,
      service_area: p.service_area || '',
      description: p.description || '',
      address: p.address || '',
    });
    setBookings(Array.isArray(b) ? b : b.bookings || []);
    if (earn) setEarnings(earn);
  };

  const loadReviews = async () => {
    try {
      const data = await getMyReviews();
      setReviewsData(data);
    } catch (e) {
      setError(errorMessage(e, 'Unable to load reviews.'));
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [p, b, earn] = await Promise.all([
          getWorkerProfile(),
          getWorkerBookings(),
          getWorkerEarnings().catch(() => ({ total_earnings: 0, completed_bookings: 0 })),
        ]);
        if (!mounted) return;
        setProfile(p);
        setForm({
          first_name: p.first_name || '',
          last_name: p.last_name || '',
          phone: p.phone || '',
          service_category: p.service_category || '',
          experience_years: p.experience_years || 0,
          hourly_rate: p.hourly_rate || 299,
          service_area: p.service_area || '',
          description: p.description || '',
          address: p.address || '',
        });
        setBookings(Array.isArray(b) ? b : b.bookings || []);
        if (earn) setEarnings(earn);
        try {
          const cats = await getCategories();
          if (!mounted) return;
          if (Array.isArray(cats) && cats.length > 0) setCategories(cats.map((c) => c.name));
        } catch {
          if (mounted) setCategories(DEFAULT_CATEGORIES);
        }
      } catch (e) {
        if (mounted) setError(errorMessage(e, 'Unable to load worker data.'));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      await load();
      if (page === 'reviews') await loadReviews();
      if (page === 'notifications') await loadNotifications();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const locate = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('Geolocation is not supported by your browser.'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => reject(new Error('Please enable browser location access to update GPS location.')),
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });

  const availability = async () => {
    if (profile?.verification_status !== 'APPROVED') {
      setError('Your account is awaiting admin approval before you can go online.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (!profile?.is_available) {
        const p = await locate();
        await updateWorkerLocation(p.latitude, p.longitude);
        await updateWorkerAvailability(true);
        setNotice('You are now online and visible to nearby customers.');
      } else {
        await updateWorkerAvailability(false);
        setNotice('You are now offline.');
      }
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Unable to update availability.'));
    } finally {
      setBusy(false);
    }
  };

  const action = async (id, fn, msg) => {
    setBusy(true);
    setError('');
    try {
      await fn(id);
      await load();
      setNotice(msg);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const rate = Number(form.hourly_rate);
    const exp = Number(form.experience_years);
    const phone = String(form.phone || '').trim();

    if (!form.first_name?.trim()) {
      setError('First name is required.');
      return;
    }
    if (phone && !/^\d{10}$/.test(phone)) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (isNaN(rate) || rate < 50 || rate > 10000) {
      setError('Hourly rate must be between ₹50 and ₹10,000 per hour.');
      return;
    }
    if (isNaN(exp) || exp < 0 || exp > 60) {
      setError('Experience years must be between 0 and 60.');
      return;
    }

    setBusy(true);
    try {
      await updateWorkerProfile(form);
      await load();
      setNotice('Profile updated successfully.');
    } catch (e) {
      setError(errorMessage(e, 'Profile update failed.'));
    } finally {
      setBusy(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const d = await getNotifications();
      setNotifications(Array.isArray(d) ? d : d.notifications || []);
    } catch (e) {
      setError(errorMessage(e, 'Notifications are not available.'));
    }
  };

  const activeBookings = bookings.filter((b) =>
    ['PENDING', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status)
  );
  const previousBookings = bookings.filter((b) =>
    ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)
  );
  const pending = bookings.filter((b) => b.status === 'PENDING');
  const active = bookings.filter((b) =>
    ['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status)
  );

  const handleCancelBooking = (bookingId) => {
    if (window.confirm('Are you sure you want to cancel this booking order? The customer will be notified.')) {
      action(
        bookingId,
        cancelWorkerBooking,
        'Booking order has been cancelled. Customer was notified.'
      );
    }
  };

  const heading = {
    overview: 'Worker Overview',
    requests: 'Booking Requests',
    earnings: 'Daily & Total Earnings',
    services: 'My Services',
    reviews: 'Customer Reviews',
    availability: 'Work Availability',
    notifications: 'Notifications',
    profile: 'My Profile',
  }[page] || 'Worker Portal';

  return (
    <DashboardLayout
      role="WORKER"
      activePage={page}
      onPageChange={(id) => {
        setPage(id);
        setError('');
        setNotice('');
        if (id === 'reviews') loadReviews();
        if (id === 'notifications') loadNotifications();
        if (id === 'earnings') getWorkerEarnings().then(setEarnings).catch(() => { });
      }}
    >
      <div className="wm-dashboard">
        <div className="wm-page-title">
          <div>
            <p className="wm-eyebrow">WORKER PORTAL</p>
            <h1>{heading}</h1>
            <p>Manage your work assignments, availability, and customer requests.</p>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <button className="wm-btn wm-btn-light" onClick={refresh} disabled={busy}>
              <i className="bi bi-arrow-clockwise" /> Refresh
            </button>
            {page === 'availability' ? (
              <button
                className={`wm-btn ${profile?.is_available ? 'wm-btn-danger' : 'wm-btn-primary'}`}
                onClick={availability}
                disabled={busy || !profile || profile?.verification_status !== 'APPROVED'}
              >
                {busy ? 'Please wait…' : profile?.is_available ? 'Go Offline' : 'Go Online'}
              </button>
            ) : (
              <span className={`badge ${profile?.is_available ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border'} px-3 py-2 fs-6 d-inline-flex align-items-center gap-2`}>
                <span className={`live-dot ${profile?.is_available ? 'bg-success' : 'bg-secondary'}`} style={{ width: 8, height: 8, borderRadius: '50%' }}></span>
                {profile?.is_available ? 'Online (Available)' : 'Offline'}
              </span>
            )}
          </div>
        </div>

        {error && <div className="wm-alert error">{error}</div>}
        {notice && <div className="wm-alert success">{notice}</div>}

        {page === 'overview' && (
          <>
            {/* Worker Earnings Widget */}
            <div className="wm-earnings-widget mb-4 p-4 rounded bg-white border">
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div>
                  <h3 className="mb-0 fw-bold fs-5"><i className="bi bi-wallet2 text-primary me-2"></i>Worker Revenue & Earnings</h3>
                  <small className="text-muted">Live summary of completed service jobs & payments</small>
                </div>
                <div className="d-flex gap-2 align-items-center">
                  <span className="badge bg-light text-dark border px-2 py-1">
                    Rate: ₹{profile?.hourly_rate || 299} / hr
                  </span>
                  <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">
                    <i className="bi bi-check2-circle me-1"></i>Active Payout Account
                  </span>
                </div>
              </div>
              <div className="row g-3">
                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="p-3 bg-primary-subtle rounded border border-primary-subtle text-center">
                    <span className="badge bg-primary mb-1">Today's Daily Earnings</span>
                    <strong className="fs-3 d-block text-primary">₹{earnings.today_earnings || 0}</strong>
                    <small className="text-muted">{earnings.today_jobs || 0} jobs completed today</small>
                  </div>
                </div>
                <div className="col-12 col-sm-6 col-lg-3">
                  <div className="p-3 bg-light rounded border text-center">
                    <span className="text-muted d-block small mb-1">Total Lifetime Earned</span>
                    <strong className="fs-3 d-block text-dark">₹{earnings.total_earnings || 0}</strong>
                    <small className="text-muted">{earnings.total_completed_jobs || earnings.completed_bookings || 0} jobs all-time</small>
                  </div>
                </div>
                <div className="col-6 col-lg-3">
                  <div className="p-3 bg-light rounded border text-center">
                    <span className="text-muted d-block small mb-1">Cash in Hand</span>
                    <strong className="fs-3 d-block text-info">₹{earnings.cash_earnings || 0}</strong>
                    <small className="text-muted">Collected directly</small>
                  </div>
                </div>
                <div className="col-6 col-lg-3">
                  <div className="p-3 bg-light rounded border text-center">
                    <span className="text-muted d-block small mb-1">Online Direct Payouts</span>
                    <strong className="fs-3 d-block text-success">₹{earnings.online_earnings || 0}</strong>
                    <small className="text-muted">Credited digitally</small>
                  </div>
                </div>
              </div>
              <div className="d-flex justify-content-end mt-3">
                <button
                  type="button"
                  className="wm-link-btn fw-semibold text-primary"
                  onClick={() => setPage('earnings')}
                >
                  <i className="bi bi-graph-up-arrow me-1"></i> View Full Daily Breakdown & Analytics →
                </button>
              </div>
            </div>

            <div className="wm-stat-grid">
              <div className="wm-stat">
                <span>Total jobs</span>
                <strong>{bookings.length}</strong>
                <i className="bi bi-briefcase" />
              </div>
              <div className="wm-stat">
                <span>New requests</span>
                <strong>{pending.length}</strong>
                <i className="bi bi-bell" />
              </div>
              <div className="wm-stat">
                <span>Active jobs</span>
                <strong>{active.length}</strong>
                <i className="bi bi-hourglass-split" />
              </div>
              <div className="wm-stat">
                <span>Rating</span>
                <strong>
                  {profile?.rating ? `${profile.rating} ★` : '—'}
                </strong>
                <i className="bi bi-star-fill text-warning" />
              </div>
            </div>

            <section className="wm-panel">
              <div className="wm-panel-head">
                <h3>Verification & Availability Status</h3>
                <div className="d-flex gap-2 align-items-center">
                  <Status value={profile?.verification_status || user?.verification_status} />
                  <span className={`wm-online-indicator ${profile?.is_available ? 'online' : ''}`} />
                  <small className="fw-semibold">
                    {profile?.is_available ? 'Online (Visible to nearby clients)' : 'Offline'}
                  </small>
                </div>
              </div>
              <p className="wm-muted mb-0">
                {profile?.verification_status === 'APPROVED'
                  ? 'Your account is verified. Keep your GPS location updated to receive booking requests from nearby customers.'
                  : 'Your account is pending verification. The admin must approve your profile before you can go online or accept jobs.'}
              </p>
            </section>

            {/* Active Accepted Job Quick Banner with 1-Click Customer Live Tracking */}
            {active.length > 0 && (
              <div className="wm-active-job-banner mb-4 p-3 rounded-3 border bg-white shadow-sm">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <div
                      className="rounded-circle bg-danger-subtle text-danger d-flex align-items-center justify-content-center"
                      style={{ width: 44, height: 44 }}
                    >
                      <i className="bi bi-geo-alt-fill fs-5"></i>
                    </div>
                    <div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-success">Active Accepted Job #{active[0].id}</span>
                        <strong className="text-dark">{active[0].service_category}</strong>
                      </div>
                      <p className="mb-0 text-muted small mt-1">
                        <strong>Client:</strong> {active[0].customer_name || 'Customer'} · 📍 {active[0].service_address}
                      </p>
                    </div>
                  </div>
                  <button
                    className="wm-btn wm-btn-primary d-flex align-items-center gap-2"
                    onClick={() => setTrackingBooking(active[0])}
                  >
                    <i className="bi bi-crosshair2"></i> Track Customer Location (Live GPS)
                  </button>
                </div>
              </div>
            )}

            <BookingList
              title="Active Assignments & Pending Requests"
              bookings={activeBookings}
              action={action}
              onTrack={(b) => setTrackingBooking(b)}
              onCancel={handleCancelBooking}
              profile={profile}
              emptyText="No active jobs or pending requests right now."
            />
          </>
        )}

        {page === 'requests' && (
          <div>
            <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
              <button
                className={`wm-btn ${requestTab === 'active' ? 'wm-btn-primary' : 'wm-btn-light border'}`}
                onClick={() => setRequestTab('active')}
              >
                <i className="bi bi-play-circle me-1"></i> Current & Pending Requests ({activeBookings.length})
              </button>
              <button
                className={`wm-btn ${requestTab === 'previous' ? 'wm-btn-primary' : 'wm-btn-light border'}`}
                onClick={() => setRequestTab('previous')}
              >
                <i className="bi bi-clock-history me-1"></i> Previous Bookings History ({previousBookings.length})
              </button>
            </div>

            {requestTab === 'active' ? (
              <BookingList
                title="Current & Pending Requests"
                bookings={activeBookings}
                action={action}
                onTrack={(b) => setTrackingBooking(b)}
                onCancel={handleCancelBooking}
                profile={profile}
                emptyText="No active booking requests right now."
              />
            ) : (
              <BookingList
                title="Previous Bookings History"
                bookings={previousBookings}
                action={action}
                onTrack={(b) => setTrackingBooking(b)}
                profile={profile}
                emptyText="No previous bookings or past order history."
              />
            )}
          </div>
        )}

        {page === 'earnings' && (
          <>
            {/* Header / Hero KPI Card */}
            <div className="wm-panel p-4 mb-4">
              <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                  <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-3 py-1 mb-2">
                    <i className="bi bi-wallet-fill me-1"></i> Real-Time Revenue System
                  </span>
                  <h2 className="fw-bold mb-1">Daily & Total Earnings</h2>
                  <p className="text-muted mb-0">Track today's income, all-time revenue, and daily historical earnings.</p>
                </div>
                <button
                  type="button"
                  className="wm-btn wm-btn-light border"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const earn = await getWorkerEarnings();
                      setEarnings(earn);
                      setNotice('Earnings refreshed.');
                    } catch (e) {
                      setError(errorMessage(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  disabled={busy}
                >
                  <i className="bi bi-arrow-clockwise me-1"></i> Refresh Earnings
                </button>
              </div>

              {/* KPI Cards Row */}
              <div className="row g-3">
                <div className="col-12 col-md-6 col-lg-3">
                  <div className="p-3 bg-primary text-white rounded-3 shadow-sm h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <small className="text-white-50 text-uppercase fw-semibold">Today's Daily Earnings</small>
                      <i className="bi bi-sun-fill fs-5 text-warning"></i>
                    </div>
                    <div className="fs-2 fw-bold mb-1">₹{earnings.today_earnings || 0}</div>
                    <div className="small text-white-50">
                      <i className="bi bi-check2-circle me-1"></i>
                      {earnings.today_jobs || 0} jobs completed today
                    </div>
                  </div>
                </div>

                <div className="col-12 col-md-6 col-lg-3">
                  <div className="p-3 bg-light rounded-3 border h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <small className="text-muted text-uppercase fw-semibold">Total Lifetime Earnings</small>
                      <i className="bi bi-cash-stack fs-5 text-success"></i>
                    </div>
                    <div className="fs-2 fw-bold text-dark mb-1">₹{earnings.total_earnings || 0}</div>
                    <div className="small text-muted">
                      Across {earnings.total_completed_jobs || earnings.completed_bookings || 0} total completed jobs
                    </div>
                  </div>
                </div>

                <div className="col-6 col-lg-3">
                  <div className="p-3 bg-light rounded-3 border h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <small className="text-muted text-uppercase fw-semibold">Cash Collected</small>
                      <i className="bi bi-cash fs-5 text-info"></i>
                    </div>
                    <div className="fs-3 fw-bold text-info mb-1">₹{earnings.cash_earnings || 0}</div>
                    <div className="small text-muted">Direct cash on delivery</div>
                  </div>
                </div>

                <div className="col-6 col-lg-3">
                  <div className="p-3 bg-light rounded-3 border h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <small className="text-muted text-uppercase fw-semibold">Online Payouts</small>
                      <i className="bi bi-credit-card-2-front fs-5 text-success"></i>
                    </div>
                    <div className="fs-3 fw-bold text-success mb-1">₹{earnings.online_earnings || 0}</div>
                    <div className="small text-muted">Paid digitally via gateway</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Breakdown for Past 7 Days */}
            <section className="wm-panel mb-4">
              <div className="wm-panel-head">
                <div>
                  <h3 className="mb-1"><i className="bi bi-calendar-week text-primary me-2"></i>Daily Earnings Breakdown (Last 7 Days)</h3>
                  <small className="text-muted">Day-by-day revenue summary</small>
                </div>
              </div>

              {earnings.daily_breakdown && earnings.daily_breakdown.length > 0 ? (
                <div className="row g-3">
                  {earnings.daily_breakdown.map((day) => {
                    const isToday = day.label === 'Today';
                    const maxAmount = Math.max(...earnings.daily_breakdown.map((d) => d.amount), 1);
                    const pct = Math.round((day.amount / maxAmount) * 100);
                    return (
                      <div className="col-12 col-md-6 col-lg-4" key={day.date}>
                        <div className={`p-3 rounded-3 border h-100 ${isToday ? 'bg-primary-subtle border-primary-subtle' : 'bg-white'}`}>
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <div>
                              <strong className={`d-block ${isToday ? 'text-primary' : 'text-dark'}`}>{day.label}</strong>
                              <small className="text-muted">{day.date}</small>
                            </div>
                            <span className={`badge ${day.amount > 0 ? (isToday ? 'bg-primary' : 'bg-success') : 'bg-secondary'}`}>
                              {day.jobs_count} {day.jobs_count === 1 ? 'job' : 'jobs'}
                            </span>
                          </div>
                          <div className="d-flex align-items-baseline justify-content-between mt-2">
                            <span className="text-muted small">Earned:</span>
                            <span className="fs-5 fw-bold text-dark">₹{day.amount}</span>
                          </div>
                          <div className="progress mt-2" style={{ height: '6px' }}>
                            <div
                              className={`progress-bar ${isToday ? 'bg-primary' : 'bg-success'}`}
                              role="progressbar"
                              style={{ width: `${Math.max(pct, day.amount > 0 ? 10 : 0)}%` }}
                              aria-valuenow={pct}
                              aria-valuemin="0"
                              aria-valuemax="100"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty text="No daily earnings history recorded yet." />
              )}
            </section>

            {/* Completed Job Earnings History */}
            <section className="wm-panel">
              <div className="wm-panel-head">
                <div>
                  <h3 className="mb-1"><i className="bi bi-receipt text-primary me-2"></i>Completed Jobs & Payouts Log</h3>
                  <small className="text-muted">List of recent jobs that generated revenue</small>
                </div>
                <span className="badge bg-light text-dark border">
                  Total Completed: {earnings.total_completed_jobs || earnings.completed_bookings || 0}
                </span>
              </div>

              {earnings.recent_completed_jobs && earnings.recent_completed_jobs.length > 0 ? (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Job ID</th>
                        <th>Customer</th>
                        <th>Service</th>
                        <th>Completion Date</th>
                        <th>Payment Mode</th>
                        <th className="text-end">Amount Earned</th>
                      </tr>
                    </thead>
                    <tbody>
                      {earnings.recent_completed_jobs.map((job) => (
                        <tr key={job.id}>
                          <td>
                            <strong>#{job.id}</strong>
                            {job.is_today && <span className="badge bg-primary ms-1">Today</span>}
                          </td>
                          <td>
                            <i className="bi bi-person me-1 text-muted"></i>
                            {job.customer_name}
                          </td>
                          <td>
                            <span className="badge bg-light text-dark border">{job.service_category}</span>
                          </td>
                          <td>
                            <small className="text-muted">{job.date || '—'}</small>
                          </td>
                          <td>
                            {job.payment_method === 'ONLINE' ? (
                              <span className="badge bg-success-subtle text-success border border-success-subtle">
                                <i className="bi bi-credit-card me-1"></i>Online Paid
                              </span>
                            ) : (
                              <span className="badge bg-info-subtle text-info border border-info-subtle">
                                <i className="bi bi-cash me-1"></i>Cash
                              </span>
                            )}
                          </td>
                          <td className="text-end">
                            <strong className="text-success fs-6">+ ₹{job.amount}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty text="No completed jobs found yet. Complete accepted bookings to begin earning revenue!" />
              )}
            </section>
          </>
        )}

        {page === 'services' && (
          <section className="wm-panel">
            <h3>Your Service Capabilities</h3>
            <div className="wm-service-summary">
              <div className="wm-service-icon">
                <i className="bi bi-tools" />
              </div>
              <div>
                <h2>{profile?.service_category || 'Service not selected'}</h2>
                <div className="d-flex flex-wrap gap-2 my-2">
                  {(profile?.service_category || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => (
                    <span key={s} className="badge bg-primary fs-6 py-2 px-3">
                      <i className="bi bi-check-circle-fill me-1"></i> {s}
                    </span>
                  ))}
                </div>
                <p className="fw-semibold">{profile?.experience_years || 0} years experience · Rate: ₹{profile?.hourly_rate || 299} / hr</p>
                <p className="text-muted">
                  {profile?.description || 'No detailed service bio added yet. Click edit to add your description.'}
                </p>
                <small className="text-muted">
                  <i className="bi bi-geo-alt" /> Service Area: {profile?.service_area || profile?.address || 'Not specified'}
                </small>
              </div>
            </div>
            <button className="wm-btn wm-btn-primary mt-3" onClick={() => setPage('profile')}>
              <i className="bi bi-pencil-square me-1"></i> Add / Edit Services in Profile
            </button>
          </section>
        )}

        {page === 'reviews' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>Customer Reviews & Ratings</h3>
              <div className="text-warning fw-bold fs-5">
                {reviewsData.average_rating ? (
                  <>★ {reviewsData.average_rating} / 5.0 ({reviewsData.total_reviews} reviews)</>
                ) : (
                  <span className="text-muted fs-6">No reviews received yet</span>
                )}
              </div>
            </div>
            {reviewsData.reviews && reviewsData.reviews.length > 0 ? (
              <div className="wm-list">
                {reviewsData.reviews.map((r) => (
                  <div key={r.id} className="p-3 border rounded mb-2 bg-light">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <div>
                        <strong>{r.customer_name}</strong>
                        <small className="text-muted ms-2">
                          {r.created_at ? new Date(r.created_at).toLocaleDateString() : ''}
                        </small>
                      </div>
                      <span className="text-warning fs-6">{'★'.repeat(r.rating)}</span>
                    </div>
                    {r.comment && <p className="mb-0">{r.comment}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <Empty text="You haven't received any customer reviews yet. Complete jobs to start gathering ratings!" />
            )}
          </section>
        )}

        {page === 'availability' && (
          <section className="wm-panel">
            <h3>Work Availability Settings</h3>
            <div className="wm-availability-state">
              <span className={`wm-online-indicator ${profile?.is_available ? 'online' : ''}`} />
              <div>
                <strong>{profile?.is_available ? 'You are currently Online' : 'You are currently Offline'}</strong>
                <p>
                  {profile?.is_available
                    ? 'Eligible nearby customers within your radius can find and book you.'
                    : 'Switch online when you are ready to accept new service requests.'}
                </p>
              </div>
            </div>
            <button
              className={`wm-btn ${profile?.is_available ? 'wm-btn-danger' : 'wm-btn-primary'}`}
              onClick={availability}
              disabled={busy || profile?.verification_status !== 'APPROVED'}
            >
              {profile?.is_available ? 'Go Offline' : 'Go Online'}
            </button>
            {profile?.verification_status !== 'APPROVED' && (
              <p className="wm-help text-danger mt-2">
                Your account must be approved by the platform admin before you can go online.
              </p>
            )}
            <p className="wm-help mt-2">
              Going online automatically refreshes and stores your browser GPS coordinates.
            </p>
          </section>
        )}

        {page === 'notifications' && (
          <section className="wm-panel">
            <div className="wm-panel-head">
              <h3>Notifications</h3>
              <button
                className="wm-link-btn"
                onClick={async () => {
                  try {
                    await markAllNotificationsRead();
                    await loadNotifications();
                  } catch (e) {
                    setError(errorMessage(e));
                  }
                }}
              >
                Mark all read
              </button>
            </div>
            {notifications.length ? (
              notifications.map((n) => (
                <div className={`wm-notification ${n.is_read ? 'read' : ''}`} key={n.id}>
                  <div>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                    <small>{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</small>
                  </div>
                  {!n.is_read && (
                    <button
                      className="wm-link-btn"
                      onClick={async () => {
                        await markNotificationRead(n.id);
                        loadNotifications();
                      }}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            ) : (
              <Empty text="No notifications yet." />
            )}
          </section>
        )}

        {page === 'profile' && (
          <section className="wm-panel">
            <h3>Worker Profile & Service Details</h3>
            <form className="wm-profile-form" onSubmit={save}>
              <label>
                First name
                <input
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  required
                />
              </label>
              <label>
                Last name
                <input
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                />
              </label>
              <label>
                Phone
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label>
                Email
                <input value={user?.email || ''} disabled />
              </label>
              <div className="full mb-3 p-3 bg-light rounded border">
                <label className="fw-bold mb-1 d-block text-dark">
                  <i className="bi bi-tools text-primary me-2"></i>Services Offered (Select Multiple Services)
                </label>
                <p className="small text-muted mb-2">
                  Click to select all skills you can perform. For example, if you know both Plumbing and Electrical, select both so customers searching for "plumber" or "electrician" can find and book you!
                </p>
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {categories.map((cat) => {
                    const selectedList = (form.service_category || '')
                      .split(',')
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    const isSelected = selectedList.includes(cat.toLowerCase());
                    return (
                      <button
                        type="button"
                        key={cat}
                        className={`btn btn-sm ${isSelected ? 'btn-primary shadow-sm' : 'btn-outline-secondary'}`}
                        onClick={() => {
                          const current = (form.service_category || '')
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const exists = current.some((s) => s.toLowerCase() === cat.toLowerCase());
                          let next;
                          if (exists) {
                            next = current.filter((s) => s.toLowerCase() !== cat.toLowerCase());
                          } else {
                            next = [...current, cat];
                          }
                          setForm({ ...form, service_category: next.join(', ') });
                        }}
                      >
                        <i className={`bi ${isSelected ? 'bi-check-circle-fill' : 'bi-plus-circle'} me-1`}></i>
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <input
                  className="form-control"
                  value={form.service_category}
                  onChange={(e) => setForm({ ...form, service_category: e.target.value })}
                  placeholder="e.g. Plumbing, Electrical, Carpentry"
                  required
                />
                <small className="text-muted d-block mt-1">
                  Active Services: <strong>{form.service_category || 'None selected'}</strong>
                </small>
              </div>
              <label>
                Experience (years)
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={form.experience_years}
                  onChange={(e) => setForm({ ...form, experience_years: e.target.value })}
                />
              </label>
              <label>
                Hourly Rate (₹)
                <input
                  type="number"
                  min="50"
                  max="10000"
                  value={form.hourly_rate}
                  onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })}
                  placeholder="299"
                  required
                />
              </label>
              <label className="full">
                Service Area / Coverage Zones
                <input
                  value={form.service_area}
                  onChange={(e) => setForm({ ...form, service_area: e.target.value })}
                  placeholder="e.g. Indiranagar, Koramangala, HSR Layout, MG Road"
                />
              </label>
              <label className="full">
                Work location / Address
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </label>
              <label className="full">
                About your service and experience
                <textarea
                  rows="4"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe your skills, qualifications, tools, and background..."
                />
              </label>
              <button className="wm-btn wm-btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Profile'}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* LIVE ROUTE / NAVIGATION MODAL */}
      {trackingBooking && (
        <LiveTrackingModal
          bookingId={trackingBooking.id}
          onClose={() => setTrackingBooking(null)}
          isWorker={true}
        />
      )}
    </DashboardLayout>
  );
}

function computeDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);
  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) return null;
  const R = 6371; // Earth radius in km
  const dLat = ((nLat2 - nLat1) * Math.PI) / 180;
  const dLon = ((nLon2 - nLon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((nLat1 * Math.PI) / 180) *
    Math.cos((nLat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(1);
}

function BookingList({
  title = 'Job Requests and Bookings',
  bookings,
  action,
  onTrack,
  onCancel,
  profile,
  emptyText = 'No bookings or requests to display.',
}) {
  return (
    <section className="wm-panel">
      <div className="wm-panel-head">
        <h3>{title}</h3>
      </div>
      {bookings.length ? (
        <div className="wm-list">
          {bookings.map((b) => {
            const isPaid = b.payment_status === 'PAID';
            const isCod = b.payment_method === 'COD';
            const wLat = b.worker_latitude != null ? b.worker_latitude : profile?.latitude;
            const wLon = b.worker_longitude != null ? b.worker_longitude : profile?.longitude;
            const distVal = b.distance_km != null
              ? Number(b.distance_km).toFixed(1)
              : computeDistanceKm(wLat, wLon, b.customer_latitude, b.customer_longitude);
            const approxMins = distVal ? Math.max(2, Math.round((Number(distVal) / 25) * 60)) : null;

            return (
              <article className="wm-booking-card" key={b.id}>
                <div className="wm-booking-main">
                  <div className="w-100">
                    <div className="d-flex align-items-center justify-content-between mb-1 flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <strong>
                          {b.service_category}
                        </strong>
                        <span className="badge bg-light text-dark border">₹{b.amount || 299}</span>
                        {isPaid ? (
                          <span className="badge bg-success-subtle text-success border border-success-subtle">
                            <i className="bi bi-check-circle-fill me-1"></i>Paid Online
                          </span>
                        ) : isCod ? (
                          <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                            <i className="bi bi-cash me-1"></i>Cash on Delivery
                          </span>
                        ) : (
                          <span className="badge bg-warning-subtle text-warning border border-warning-subtle">
                            <i className="bi bi-clock me-1"></i>Payment Pending
                          </span>
                        )}
                      </div>
                      <Status value={b.status} />
                    </div>

                    <p className="mb-1">
                      <strong>Client:</strong> {b.customer_name || 'Customer'} ·{' '}
                      <span className="text-secondary">{b.service_address}</span>
                    </p>
                    <p className="wm-muted mb-1">{b.description}</p>

                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 text-primary small">
                      <span>
                        <i className="bi bi-telephone me-1" /> {b.customer_phone || 'No phone provided'} ·{' '}
                        {b.created_at ? new Date(b.created_at).toLocaleString() : ''}
                        {b.transaction_id ? ` · Txn: ${b.transaction_id}` : ''}
                      </span>
                    </div>

                    {/* Prominent Distance & Location Indicator */}
                    <div className="mt-2 p-2 rounded-3 bg-light border d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className={`badge ${b.status === 'PENDING' ? 'bg-primary' : 'bg-dark'} fs-6 py-1 px-2`}>
                          <i className="bi bi-geo-alt-fill text-warning me-1"></i>
                          {distVal ? `${distVal} km away` : 'Within 30 km local radius'}
                        </span>
                        {approxMins && (
                          <span className="badge bg-success-subtle text-success border border-success-subtle py-1 px-2">
                            <i className="bi bi-bicycle me-1"></i> ~{approxMins} mins travel time
                          </span>
                        )}
                      </div>
                      <div className="small text-muted d-flex align-items-center gap-1">
                        <i className="bi bi-pin-map text-danger"></i>
                        <span className="text-truncate" style={{ maxWidth: '280px' }} title={b.service_address}>
                          {b.service_address || 'Customer destination'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="wm-row-actions">
                  {b.status === 'PENDING' && (
                    <>
                      <button
                        className="wm-btn wm-btn-primary fw-bold"
                        onClick={() =>
                          action(
                            b.id,
                            (id) => respondToBooking(id, 'ACCEPT'),
                            'Booking accepted successfully.'
                          )
                        }
                      >
                        <i className="bi bi-check-lg me-1"></i> Accept {distVal ? `(~${distVal} km)` : ''}
                      </button>
                      <button
                        className="wm-btn wm-btn-danger"
                        onClick={() =>
                          action(
                            b.id,
                            (id) => respondToBooking(id, 'REJECT'),
                            'Request rejected.'
                          )
                        }
                      >
                        <i className="bi bi-x-lg me-1"></i> Reject
                      </button>
                      {onTrack && (
                        <button
                          type="button"
                          className="wm-btn wm-btn-light border text-primary fw-semibold"
                          onClick={() => onTrack(b)}
                          title="Preview customer location and road route on map before accepting"
                        >
                          <i className="bi bi-map-fill me-1"></i> View Route & Map
                        </button>
                      )}
                    </>
                  )}

                  {/* Customer live tracking button for accepted and active assignments */}
                  {['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status) && onTrack && (
                    <button
                      className="wm-btn wm-btn-light border text-danger fw-semibold"
                      onClick={() => onTrack(b)}
                      title="Track live customer location & turn-by-turn route on GPS map"
                    >
                      <i className="bi bi-geo-alt-fill text-danger me-1"></i> Track Customer Location
                    </button>
                  )}

                  {/* Worker Cancel Order Button before work starts */}
                  {['ACCEPTED', 'ON_THE_WAY'].includes(b.status) && onCancel && (
                    <button
                      type="button"
                      className="wm-btn wm-btn-light text-danger border border-danger-subtle fw-semibold"
                      onClick={() => onCancel(b.id)}
                      title="Cancel this accepted job assignment"
                    >
                      <i className="bi bi-x-circle me-1"></i> Cancel Order
                    </button>
                  )}

                  {b.status === 'ACCEPTED' && (
                    <button
                      className="wm-btn wm-btn-primary"
                      onClick={() =>
                        action(
                          b.id,
                          startWorkerJourney,
                          'Journey started! Customer notified you are on the way.'
                        )
                      }
                    >
                      <i className="bi bi-bicycle me-1"></i> Start Journey (On The Way)
                    </button>
                  )}

                  {b.status === 'ON_THE_WAY' && (
                    <button
                      className="wm-btn wm-btn-primary"
                      onClick={() =>
                        action(
                          b.id,
                          startWorkerJob,
                          'Job marked as in progress. You have arrived at location.'
                        )
                      }
                    >
                      <i className="bi bi-play-circle me-1"></i> Start Job (Arrived)
                    </button>
                  )}

                  {b.status === 'IN_PROGRESS' && (
                    <button
                      className="wm-btn wm-btn-success text-white"
                      onClick={() =>
                        action(
                          b.id,
                          completeWorkerJob,
                          'Job completed successfully! Earnings credited.'
                        )
                      }
                    >
                      <i className="bi bi-check-circle me-1"></i> Complete Job
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty text={emptyText} />
      )}
    </section>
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
