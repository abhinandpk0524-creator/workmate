import React, { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../services/api';
import {
  getCategories,
  getNearbyWorkers,
  getWorkerDetail,
  createBooking,
  getMyBookings,
  cancelBooking,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  createReview,
  getCustomerProfile,
  updateCustomerProfile,
  payBooking,
} from '../services/customerService';
import LiveTrackingModal from '../components/LiveTrackingModal';
import PaymentModal from '../components/PaymentModal';
import ComplaintModal from '../components/ComplaintModal';
import AIChatBot from '../components/AIChatBot';
import MapLocationPickerModal from '../components/MapLocationPickerModal';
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

const Panel = ({ title, children, action }) => (
  <section className="wm-panel">
    <div className="wm-panel-head">
      <h3>{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

const Status = ({ value }) => (
  <span className={`wm-status ${String(value || '').toLowerCase()}`}>
    {String(value || 'UNKNOWN').replaceAll('_', ' ')}
  </span>
);

export default function CustomerDashboard() {
  const { user, setUser } = useAuth();
  const [page, setPage] = useState('overview');
  const [coords, setCoords] = useState(null);
  const [locationError, setLocationError] = useState('');

  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [category, setCategory] = useState('');
  const [radius, setRadius] = useState(30);
  const [workers, setWorkers] = useState([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [bookings, setBookings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [viewWorker, setViewWorker] = useState(null);
  const [workerDetails, setWorkerDetails] = useState(null);
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [detectingAddress, setDetectingAddress] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [serviceHours, setServiceHours] = useState(1);
  const [trackingBooking, setTrackingBooking] = useState(null);
  const [paymentBooking, setPaymentBooking] = useState(null);
  const [complaintBooking, setComplaintBooking] = useState(null);
  const [showPastHistory, setShowPastHistory] = useState(false);
  const [profile, setProfile] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
  });

  const [notifications, setNotifications] = useState([]);
  const [review, setReview] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const refreshBookings = async () => {
    const d = await getMyBookings();
    setBookings(Array.isArray(d) ? d : d.bookings || []);
  };

  const refreshNotifications = async () => {
    const d = await getNotifications();
    setNotifications(Array.isArray(d) ? d : d.notifications || []);
  };

  const locate = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
        });
      },
      (e) => {
        setLocationError(
          e.code === 1
            ? 'Location permission was denied. Please allow location access to discover nearby workers.'
            : 'Unable to acquire your GPS coordinates. Please try again.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    let mounted = true;
    // Geolocation (browser API, not setState-only path — triggered asynchronously by browser)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (mounted) setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude });
        },
        (e) => {
          if (mounted)
            setLocationError(
              e.code === 1
                ? 'Location permission was denied. Please allow location access to discover nearby workers.'
                : 'Unable to acquire your GPS coordinates. Please try again.'
            );
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
      );
    }
    (async () => {
      try {
        const [catData, bookData] = await Promise.all([getCategories(), getMyBookings()]);
        if (!mounted) return;
        if (Array.isArray(catData) && catData.length > 0) setCategories(catData.map((c) => c.name));
        setBookings(Array.isArray(bookData) ? bookData : bookData.bookings || []);
      } catch (e) {
        if (mounted) setError(errorMessage(e, 'Unable to load bookings.'));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const active = bookings.filter((b) =>
    ['PENDING', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status)
  );
  const pastBookings = bookings.filter((b) =>
    ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)
  );

  const search = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!category) {
      setError('Please choose a service category.');
      return;
    }
    if (!coords) {
      setError('Please enable and share your current GPS location to find nearby workers.');
      return;
    }
    setBusy(true);
    setSearched(true);
    try {
      const d = await getNearbyWorkers(coords.latitude, coords.longitude, Math.min(radius, 30), category);
      const list = Array.isArray(d) ? d : d.workers || [];
      // Strictly enforce 30 km local area boundary limit
      const localWorkers = list.filter((w) => w.distance == null || Number(w.distance) <= 30.0);
      setWorkers(localWorkers);
      if (page !== 'find') setPage('find');
    } catch (err) {
      setError(errorMessage(err, 'Could not find workers.'));
    } finally {
      setBusy(false);
    }
  };

  const detectCurrentLocationAddress = async (forcedCoords = null) => {
    setDetectingAddress(true);
    let lat = forcedCoords?.latitude || coords?.latitude;
    let lon = forcedCoords?.longitude || coords?.longitude;

    if (!lat || !lon) {
      try {
        const pos = await new Promise((resolve, reject) => {
          if (!navigator.geolocation) return reject(new Error('Geolocation not supported'));
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          });
        });
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
        setCoords({ latitude: lat, longitude: lon });
      } catch {
        lat = 9.9816;
        lon = 76.2999;
        setCoords({ latitude: lat, longitude: lon });
      }
    }

    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`
      );
      if (resp.ok) {
        const data = await resp.json();
        if (data?.display_name) {
          setAddress(data.display_name);
          setDetectingAddress(false);
          return;
        }
      }
    } catch {
      // Fallback below
    }
    setAddress(`Current Location (GPS: ${lat.toFixed(4)}, ${lon.toFixed(4)} · Local Area)`);
    setDetectingAddress(false);
  };

  const handleSelectWorkerForBooking = (w) => {
    setSelected(w);
    if (!description) {
      setDescription(`Service visit requested for ${w.service_category || 'home repair'}`);
    }
    detectCurrentLocationAddress();
  };

  const openWorkerDetails = async (worker) => {
    setViewWorker(worker);
    setWorkerDetails(null);
    try {
      const details = await getWorkerDetail(worker.worker_id);
      setWorkerDetails(details);
    } catch {
      setWorkerDetails(worker);
    }
  };

  const book = async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (!coords) {
      setError('Please enable and acquire your GPS location before creating a booking.');
      return;
    }
    const cleanAddress = address.trim();
    const cleanDesc = description.trim();
    if (cleanAddress.length < 5) {
      setError('Please provide a detailed service address (at least 5 characters).');
      return;
    }
    if (cleanDesc.length < 5) {
      setError('Please provide a detailed description of the work needed (at least 5 characters).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const calcAmount = Number((Number(selected.hourly_rate || 299.00) * Number(serviceHours || 1)).toFixed(2));
      const d = await createBooking({
        worker_id: selected.worker_id,
        service_category: selected.service_category,
        description: `${cleanDesc} (${serviceHours} ${serviceHours === 1 ? 'hr' : 'hrs'} service needed)`,
        service_address: cleanAddress,
        customer_latitude: coords.latitude,
        customer_longitude: coords.longitude,
        payment_method: paymentMethod,
        hours: Number(serviceHours || 1),
        amount: calcAmount,
      });
      const createdBooking = d.booking || {
        id: d.id,
        amount: calcAmount,
        worker_name: selected.name,
        payment_method: paymentMethod,
      };
      setNotice(d.message || 'Booking request sent successfully.');
      setSelected(null);
      setServiceHours(1);
      setAddress('');
      setDescription('');
      await refreshBookings();
      setPage('bookings');
      if (paymentMethod === 'ONLINE') {
        setPaymentBooking(createdBooking);
      }
    } catch (err) {
      setError(errorMessage(err, 'Booking could not be created.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentConfirm = async (paymentData) => {
    if (!paymentBooking?.id) return;
    try {
      await payBooking(paymentBooking.id, paymentData);
      setNotice(`Payment of ₹${paymentData.amount} successful! Transaction ID: ${paymentData.transaction_id || 'COD'}`);
      setPaymentBooking(null);
      await refreshBookings();
    } catch (err) {
      setError(errorMessage(err, 'Payment could not be processed.'));
      throw err;
    }
  };

  const cancel = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    setBusy(true);
    try {
      await cancelBooking(id);
      await refreshBookings();
      setNotice('Booking cancelled successfully.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const loadProfile = async () => {
    try {
      const d = await getCustomerProfile();
      setProfile({
        first_name: d.first_name || '',
        last_name: d.last_name || '',
        phone: d.phone || '',
      });
    } catch (e) {
      setProfile({
        first_name: user?.first_name || '',
        last_name: user?.last_name || '',
        phone: user?.phone || '',
      });
      setError(errorMessage(e, 'Could not fetch profile.'));
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await updateCustomerProfile(profile);
      const next = { ...user, ...d };
      setUser(next);
      localStorage.setItem('user', JSON.stringify(next));
      setNotice('Profile updated successfully.');
    } catch (err) {
      setError(errorMessage(err, 'Unable to update profile.'));
    } finally {
      setBusy(false);
    }
  };

  const openNotifications = async () => {
    setPage('notifications');
    try {
      await refreshNotifications();
    } catch (e) {
      setError(errorMessage(e, 'Notifications are not available.'));
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await createReview({ booking: review.id, rating, comment });
      setNotice('Thank you! Your review has been submitted.');
      setReview(null);
      setComment('');
      setRating(5);
      await refreshBookings();
    } catch (e) {
      setError(errorMessage(e, 'Unable to submit review.'));
    }
  };

  const heading = {
    overview: ['Customer Overview', 'Find trusted professionals and manage service bookings.'],
    find: ['Find a Professional', 'Search verified, approved workers near your GPS coordinates.'],
    bookings: ['My Bookings', 'Track live service requests, status changes, and history.'],
    notifications: ['Notifications', 'Live updates on your bookings.'],
    profile: ['My Profile', 'Manage your contact information and details.'],
  }[page] || ['Customer Space', ''];

  return (
    <DashboardLayout
      role="CUSTOMER"
      activePage={page}
      onPageChange={(id) => {
        setPage(id);
        setError('');
        setNotice('');
        if (id === 'profile') loadProfile();
        if (id === 'notifications') openNotifications();
        if (id === 'bookings') refreshBookings().catch(() => {});
      }}
    >
      <div className="wm-dashboard">
        <div className="wm-page-title">
          <div>
            <p className="wm-eyebrow">CUSTOMER PORTAL</p>
            <h1>{heading[0]}</h1>
            <p>{heading[1]}</p>
          </div>
          <button
            className="wm-btn wm-btn-light"
            onClick={() => {
              refreshBookings();
              if (page === 'notifications') refreshNotifications();
            }}
          >
            <i className="bi bi-arrow-clockwise" /> Refresh
          </button>
        </div>

        {error && <div className="wm-alert error">{error}</div>}
        {notice && <div className="wm-alert success">{notice}</div>}

        {page === 'overview' && (
          <>
            <div className="wm-stat-grid">
              <div className="wm-stat">
                <span>Total bookings</span>
                <strong>{bookings.length}</strong>
                <i className="bi bi-clipboard-check" />
              </div>
              <div className="wm-stat">
                <span>Active bookings</span>
                <strong>{active.length}</strong>
                <i className="bi bi-hourglass-split" />
              </div>
              <div className="wm-stat">
                <span>Completed jobs</span>
                <strong>{bookings.filter((b) => b.status === 'COMPLETED').length}</strong>
                <i className="bi bi-check2-circle" />
              </div>
            </div>

            <Panel title="Find a Nearby Professional">
              <div className="wm-local-area-banner">
                <span className="d-flex align-items-center gap-2">
                  <i className="bi bi-geo-alt-fill text-primary"></i>
                  <span><strong>Local Area Network:</strong> Showing verified specialists within a strict <strong>30 km boundary</strong></span>
                </span>
                <span className="badge bg-primary">Max 30 km</span>
              </div>

              <form className="wm-search-form" onSubmit={search}>
                <label>
                  Service category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    <option value="">Select service category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Search radius (Local Area Limit)
                  <select
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                  >
                    <option value="5">Within 5 km</option>
                    <option value="10">Within 10 km</option>
                    <option value="20">Within 20 km</option>
                    <option value="30">Within 30 km (Local Area Max)</option>
                  </select>
                </label>
                <div className="wm-location-state">
                  {coords ? (
                    <span className="text-success">
                      <i className="bi bi-geo-alt-fill" /> GPS Location Ready
                    </span>
                  ) : (
                    <button type="button" className="wm-link-btn" onClick={locate}>
                      <i className="bi bi-crosshair" /> Share GPS Location
                    </button>
                  )}
                </div>
                <button className="wm-btn wm-btn-primary" disabled={busy}>
                  {busy ? 'Searching…' : 'Find Workers'} <i className="bi bi-search" />
                </button>
              </form>
              {locationError && <p className="wm-help error-text">{locationError}</p>}
            </Panel>

            {/* Active Bookings on Overview with immediate Cancel Order button */}
            {active.length > 0 && (
              <Panel
                title="Current Active Orders"
                action={
                  <button className="wm-link-btn" onClick={() => setPage('bookings')}>
                    Manage all ({active.length})
                  </button>
                }
              >
                {active.map((b) => (
                  <div className="wm-booking-row" key={b.id}>
                    <BookingRow booking={b} />
                    <div className="wm-row-actions">
                      {/* Cancel Order directly visible before clicking more */}
                      {['PENDING', 'ACCEPTED', 'ON_THE_WAY'].includes(b.status) && (
                        <button
                          className="wm-btn wm-btn-outline-danger fw-semibold"
                          onClick={() => cancel(b.id)}
                          disabled={busy}
                          title="Cancel order before worker begins work"
                        >
                          <i className="bi bi-x-circle me-1"></i> Cancel Order
                        </button>
                      )}
                      {['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status) && (
                        <button
                          className="wm-btn wm-btn-light text-primary border fw-semibold"
                          onClick={() => setTrackingBooking(b)}
                        >
                          <i className="bi bi-geo-alt-fill text-danger me-1"></i> Track Live Location
                        </button>
                      )}
                      {b.payment_status === 'PENDING' && b.status !== 'CANCELLED' && (
                        <button
                          className="wm-btn wm-btn-primary"
                          onClick={() => setPaymentBooking(b)}
                        >
                          <i className="bi bi-credit-card me-1"></i> Pay ₹{b.amount || 299}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </Panel>
            )}

            {/* Previous Booking History (Collapsed by default, opens on Show More) */}
            <Panel
              title="Previous Booking History"
              action={
                pastBookings.length > 0 && (
                  <button
                    className="wm-link-btn"
                    onClick={() => {
                      setShowPastHistory(true);
                      setPage('bookings');
                    }}
                  >
                    Show More ({pastBookings.length}) →
                  </button>
                )
              }
            >
              <p className="text-muted small mb-0">
                {pastBookings.length > 0
                  ? `${pastBookings.length} previous completed/past orders available. Click "Show More" to view them.`
                  : 'Your past completed booking history will appear here once jobs are finished.'}
              </p>
            </Panel>
          </>
        )}

        {page === 'find' && (
          <>
            <Panel title="Search Verified Workers Near You">
              <form className="wm-search-form" onSubmit={search}>
                <label>
                  Service category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  >
                    <option value="">Select service</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Search radius (Max 30 km)
                  <select
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                  >
                    <option value="5">5 km</option>
                    <option value="10">10 km</option>
                    <option value="20">20 km</option>
                    <option value="30">30 km (Local Area Limit)</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="wm-btn wm-btn-light"
                  onClick={locate}
                >
                  <i className="bi bi-crosshair" />{' '}
                  {coords ? 'Update GPS' : 'Get GPS'}
                </button>
                <button className="wm-btn wm-btn-primary" disabled={busy}>
                  {busy ? 'Searching…' : 'Search Workers'}
                </button>
              </form>
              {locationError && <p className="wm-help error-text">{locationError}</p>}
            </Panel>

            <div className="wm-worker-grid">
              {workers.map((w) => (
                <article className="wm-worker-card" key={w.worker_id}>
                  <div className="wm-worker-avatar">
                    <i className="bi bi-person-badge" />
                  </div>
                  <div className="wm-worker-info">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <h3>{w.name || `${w.first_name || ''} ${w.last_name || ''}`}</h3>
                      <span className="wm-badge-approved">
                        <i className="bi bi-patch-check-fill text-primary" /> Verified
                      </span>
                    </div>
                    <p className="mb-1">
                      <strong>{w.service_category}</strong> · {w.experience_years || 0} yrs experience
                    </p>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-bold text-success">
                        <i className="bi bi-tag-fill me-1" />₹{w.hourly_rate || 299}/hr
                      </span>
                      <span className="text-warning">
                        {w.rating ? (
                          <>
                            <i className="bi bi-star-fill" /> {w.rating}{' '}
                            <small className="text-muted">({w.rating_count} reviews)</small>
                          </>
                        ) : (
                          <small className="text-muted">★ New Professional</small>
                        )}
                      </span>
                    </div>
                    <small className="text-muted d-block">
                      <i className="bi bi-geo-alt" />{' '}
                      {w.distance != null ? `${Number(w.distance).toFixed(1)} km away` : (w.service_area || w.address || 'Local area')}
                    </small>
                  </div>
                  <div className="d-flex gap-2 mt-3">
                    <button
                      className="wm-btn wm-btn-light flex-grow-1"
                      onClick={() => openWorkerDetails(w)}
                    >
                      View Profile
                    </button>
                    <button
                      className="wm-btn wm-btn-primary flex-grow-1"
                      onClick={() => handleSelectWorkerForBooking(w)}
                    >
                      Book Now
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {searched && !workers.length && !busy && (
              <Empty text="No approved, online workers found for this service within the selected radius." />
            )}
          </>
        )}

        {page === 'bookings' && (
          <>
            {/* CURRENT ACTIVE BOOKINGS - Cancel order shown directly before clicking more */}
            <Panel
              title="Current Active Bookings"
              action={
                <button className="wm-link-btn" onClick={() => refreshBookings()} disabled={busy}>
                  <i className="bi bi-arrow-clockwise me-1"></i>Refresh
                </button>
              }
            >
              {active.length ? (
                active.map((b) => (
                  <div className="wm-booking-row" key={b.id}>
                    <BookingRow booking={b} />
                    <div className="wm-row-actions">
                      {/* Cancel Order directly visible before clicking more */}
                      {['PENDING', 'ACCEPTED', 'ON_THE_WAY'].includes(b.status) && (
                        <button
                          className="wm-btn wm-btn-outline-danger fw-semibold"
                          onClick={() => cancel(b.id)}
                          disabled={busy}
                          title="Cancel booking before worker begins work"
                        >
                          <i className="bi bi-x-circle me-1"></i> Cancel Order
                        </button>
                      )}

                      {/* Live Tracking for active bookings (after worker accepts) */}
                      {['ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'].includes(b.status) && (
                        <button
                          className="wm-btn wm-btn-light text-primary border fw-semibold"
                          onClick={() => setTrackingBooking(b)}
                          title="View live GPS worker movement & route"
                        >
                          <i className="bi bi-geo-alt-fill text-danger me-1"></i> Track Live Location
                        </button>
                      )}

                      {/* Pending acceptance notification */}
                      {b.status === 'PENDING' && (
                        <span
                          className="small text-muted py-1 px-2 bg-light border rounded d-inline-flex align-items-center"
                          title="Worker will review and accept your request before live GPS tracking unlocks"
                        >
                          <i className="bi bi-hourglass-split me-1 text-warning"></i> Tracking unlocks when worker accepts
                        </span>
                      )}

                      {/* Online payment button if pending */}
                      {b.payment_status === 'PENDING' && b.status !== 'CANCELLED' && (
                        <button
                          className="wm-btn wm-btn-primary"
                          onClick={() => setPaymentBooking(b)}
                        >
                          <i className="bi bi-credit-card me-1"></i> Pay ₹{b.amount || 299}
                        </button>
                      )}

                      {/* Once work has started, cancellation option is closed */}
                      {b.status === 'IN_PROGRESS' && (
                        <span
                          className="small text-muted py-1 px-2 bg-light border rounded d-inline-flex align-items-center"
                          title="Worker has started the work. Cancellation is closed."
                        >
                          <i className="bi bi-tools me-1 text-primary"></i> Work Started (In Progress)
                        </span>
                      )}

                      {/* Complaint button for active bookings */}
                      <button
                        className="wm-btn wm-btn-light text-secondary border"
                        onClick={() => setComplaintBooking(b)}
                        title="Report an issue or complaint to platform admin"
                      >
                        <i className="bi bi-flag me-1"></i> Report Issue
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 bg-light rounded-3 border text-center my-2">
                  <i className="bi bi-calendar2-check text-muted fs-3 d-block mb-2"></i>
                  <p className="mb-2 text-dark fw-semibold">No active service bookings in progress.</p>
                  <button className="wm-btn wm-btn-primary btn-sm" onClick={() => setPage('find')}>
                    <i className="bi bi-search me-1"></i> Find a Worker Nearby
                  </button>
                </div>
              )}
            </Panel>

            {/* PREVIOUS BOOKING HISTORY - Hidden by default, shown upon clicking Show More */}
            <Panel
              title="Previous Booking History"
              action={
                pastBookings.length > 0 && (
                  <button
                    type="button"
                    className="wm-btn wm-btn-light border btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                    onClick={() => setShowPastHistory(!showPastHistory)}
                  >
                    {showPastHistory ? (
                      <>
                        <i className="bi bi-chevron-up"></i> Hide Previous History
                      </>
                    ) : (
                      <>
                        <i className="bi bi-chevron-down"></i> Show More ({pastBookings.length} Past Bookings)
                      </>
                    )}
                  </button>
                )
              }
            >
              {showPastHistory ? (
                <div className="mt-2">
                  {pastBookings.map((b) => (
                    <div className="wm-booking-row" key={b.id}>
                      <BookingRow booking={b} />
                      <div className="wm-row-actions">
                        {/* Review rating */}
                        {b.status === 'COMPLETED' && !b.review && (
                          <button
                            className="wm-btn wm-btn-primary"
                            onClick={() => setReview(b)}
                          >
                            <i className="bi bi-star me-1"></i> Rate Worker
                          </button>
                        )}
                        {b.review && (
                          <span className="text-success fw-bold small">
                            ★ {b.review.rating} / 5 Reviewed
                          </span>
                        )}

                        {/* Complaint button */}
                        <button
                          className="wm-btn wm-btn-light text-secondary border"
                          onClick={() => setComplaintBooking(b)}
                          title="Report an issue or complaint to platform admin"
                        >
                          <i className="bi bi-flag me-1"></i> Report Issue
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-light rounded-3 border text-center">
                  <p className="mb-0 text-muted small">
                    {pastBookings.length > 0 ? (
                      <>
                        <i className="bi bi-clock-history me-1"></i>
                        Previous booking history ({pastBookings.length} past orders) is hidden to keep your dashboard clean.{' '}
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-primary fw-semibold"
                          onClick={() => setShowPastHistory(true)}
                        >
                          Click Show More to view previous history →
                        </button>
                      </>
                    ) : (
                      'No past completed bookings yet.'
                    )}
                  </p>
                </div>
              )}
            </Panel>
          </>
        )}

        {page === 'notifications' && (
          <Panel
            title="Your Notifications"
            action={
              <button
                className="wm-link-btn"
                onClick={async () => {
                  try {
                    await markAllNotificationsRead();
                    await refreshNotifications();
                  } catch (e) {
                    setError(errorMessage(e));
                  }
                }}
              >
                Mark all read
              </button>
            }
          >
            {notifications.length ? (
              notifications.map((n) => (
                <div
                  className={`wm-notification ${n.is_read ? 'read' : ''}`}
                  key={n.id}
                >
                  <div>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                    <small>
                      {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                    </small>
                  </div>
                  {!n.is_read && (
                    <button
                      className="wm-link-btn"
                      onClick={async () => {
                        try {
                          await markNotificationRead(n.id);
                          await refreshNotifications();
                        } catch (e) {
                          setError(errorMessage(e));
                        }
                      }}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            ) : (
              <Empty text="You're all caught up with your notifications." />
            )}
          </Panel>
        )}

        {page === 'profile' && (
          <Panel title="Personal Information">
            <form className="wm-profile-form" onSubmit={saveProfile}>
              <label>
                First name
                <input
                  value={profile.first_name}
                  onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                  required
                />
              </label>
              <label>
                Last name
                <input
                  value={profile.last_name}
                  onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                />
              </label>
              <label>
                Email address
                <input value={user?.email || ''} disabled />
              </label>
              <label>
                Phone number
                <input
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </label>
              <button className="wm-btn wm-btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          </Panel>
        )}
      </div>

      {/* WORKER DETAILS MODAL */}
      {viewWorker && (
        <div className="wm-modal-backdrop" onClick={() => setViewWorker(null)}>
          <div className="wm-modal" onClick={(e) => e.stopPropagation()}>
            <button className="wm-modal-close" onClick={() => setViewWorker(null)}>
              <i className="bi bi-x-lg" />
            </button>
            <h2>{viewWorker.name || 'Worker Profile'}</h2>
            <p className="text-primary fw-semibold mb-2">
              {viewWorker.service_category} · {viewWorker.experience_years || 0} years experience
            </p>
            <p className="text-warning mb-2">
              {viewWorker.rating ? (
                <>
                  <i className="bi bi-star-fill" /> {viewWorker.rating} / 5.0 (
                  {viewWorker.rating_count} reviews)
                </>
              ) : (
                '★ New Professional (No reviews yet)'
              )}
            </p>
            <p className="wm-muted mb-3">
              {workerDetails?.description || viewWorker.description || 'No additional bio provided.'}
            </p>
            <p className="small text-muted mb-3">
              <i className="bi bi-geo-alt" /> Located at: {viewWorker.address || 'Local area'}
            </p>

            {workerDetails?.reviews && workerDetails.reviews.length > 0 && (
              <div className="mt-3">
                <h4>Customer Reviews</h4>
                <div className="wm-reviews-list">
                  {workerDetails.reviews.map((r) => (
                    <div key={r.id} className="p-2 border rounded mb-2 bg-light">
                      <div className="d-flex justify-content-between">
                        <strong>{r.customer_name}</strong>
                        <span className="text-warning">{'★'.repeat(r.rating)}</span>
                      </div>
                      {r.comment && <p className="mb-0 small">{r.comment}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="d-flex gap-2 mt-4">
              <button
                className="wm-btn wm-btn-primary flex-grow-1"
                onClick={() => {
                  handleSelectWorkerForBooking(viewWorker);
                  setViewWorker(null);
                }}
              >
                Book This Worker
              </button>
              <button
                className="wm-btn wm-btn-light"
                onClick={() => setViewWorker(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOOKING MODAL */}
      {selected && (
        <div className="wm-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="wm-modal" onClick={(e) => e.stopPropagation()}>
            <button className="wm-modal-close" onClick={() => setSelected(null)}>
              <i className="bi bi-x-lg" />
            </button>
            <h2>Book {selected.name || 'this worker'}</h2>
            <div className="d-flex justify-content-between align-items-center mb-3 p-2 bg-light rounded border">
              <div>
                <strong>{selected.service_category}</strong>
                <div className="small text-muted">
                  <i className="bi bi-geo-alt me-1"></i>
                  {selected.distance != null ? `${Number(selected.distance).toFixed(1)} km away` : (selected.service_area || selected.address || 'Local area')}
                </div>
              </div>
              <div className="text-end">
                <span className="badge bg-success fs-6">₹{selected.hourly_rate || 299} / hr</span>
              </div>
            </div>

            <form onSubmit={book}>
              {/* Service Duration (Hours) & Live Dynamic Total Amount */}
              <div className="mb-3 p-3 bg-light rounded border">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <label className="fw-bold mb-0 text-dark">
                    <i className="bi bi-clock-history me-1 text-primary"></i> Service Duration Needed
                  </label>
                  <span className="badge bg-primary fs-6 px-2 py-1">
                    Total: ₹{((selected.hourly_rate || 299) * (serviceHours || 1)).toFixed(0)}
                  </span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <select
                    className="form-select fw-semibold"
                    value={serviceHours}
                    onChange={(e) => setServiceHours(Math.max(1, parseInt(e.target.value) || 1))}
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                      <option key={h} value={h}>
                        {h} {h === 1 ? 'Hour' : 'Hours'} — ₹{((selected.hourly_rate || 299) * h).toFixed(0)} (at ₹{selected.hourly_rate || 299}/hr)
                      </option>
                    ))}
                  </select>
                </div>
                <small className="text-muted d-block mt-2">
                  <i className="bi bi-info-circle me-1 text-primary"></i>
                  Base rate: ₹{selected.hourly_rate || 299}/hr × {serviceHours} {serviceHours === 1 ? 'hour' : 'hours'} = ₹{((selected.hourly_rate || 299) * (serviceHours || 1)).toFixed(0)}
                </small>
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-2">
                  <label className="fw-semibold mb-0">Service Address</label>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 py-1 px-2 fw-semibold"
                      onClick={() => setShowMapPicker(true)}
                    >
                      <i className="bi bi-map-fill"></i> Select on Map
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-primary p-0 text-decoration-none"
                      onClick={() => detectCurrentLocationAddress()}
                      disabled={detectingAddress}
                    >
                      <i className="bi bi-crosshair2 me-1"></i>
                      {detectingAddress ? 'Locating GPS…' : 'Use Current GPS'}
                    </button>
                  </div>
                </div>
                <div className="input-group">
                  <span className="input-group-text bg-light text-primary">
                    <i className="bi bi-geo-alt-fill"></i>
                  </span>
                  <input
                    className="form-control"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={detectingAddress ? 'Acquiring your current GPS location…' : 'Selected service location address'}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setShowMapPicker(true)}
                    title="Open interactive map to pick location"
                  >
                    <i className="bi bi-pin-map"></i>
                  </button>
                </div>
                <div className="d-flex align-items-center gap-2 mt-1">
                  <span className="badge bg-success-subtle text-success border border-success-subtle">
                    <i className="bi bi-check-circle-fill me-1"></i> GPS Coordinates Synced
                  </span>
                  <small className="text-muted">Auto-detected or selected on map</small>
                </div>
              </div>
              <label>
                Describe the work needed
                <textarea
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Please describe what needs repair or servicing in detail..."
                  required
                />
              </label>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block">Payment Option</label>
                <div className="d-flex gap-3">
                  <label className="d-flex align-items-center gap-2 p-2 border rounded flex-grow-1 cursor-pointer bg-white">
                    <input
                      type="radio"
                      name="payment_method"
                      value="COD"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                    />
                    <div>
                      <div className="fw-semibold"><i className="bi bi-cash me-1 text-primary"></i>Cash on Delivery</div>
                      <small className="text-muted">Pay worker directly upon completion</small>
                    </div>
                  </label>
                  <label className="d-flex align-items-center gap-2 p-2 border rounded flex-grow-1 cursor-pointer bg-white">
                    <input
                      type="radio"
                      name="payment_method"
                      value="ONLINE"
                      checked={paymentMethod === 'ONLINE'}
                      onChange={() => setPaymentMethod('ONLINE')}
                    />
                    <div>
                      <div className="fw-semibold"><i className="bi bi-credit-card me-1 text-success"></i>Pay Online</div>
                      <small className="text-muted">Instant Card, UPI or Netbanking</small>
                    </div>
                  </label>
                </div>
              </div>

              <button className="wm-btn wm-btn-primary w-100" disabled={busy}>
                {busy
                  ? 'Sending request…'
                  : paymentMethod === 'ONLINE'
                  ? `Proceed to Pay ₹${((selected.hourly_rate || 299) * (serviceHours || 1)).toFixed(0)}`
                  : `Confirm Cash Booking (₹${((selected.hourly_rate || 299) * (serviceHours || 1)).toFixed(0)})`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW MODAL */}
      {review && (
        <div className="wm-modal-backdrop" onClick={() => setReview(null)}>
          <div className="wm-modal" onClick={(e) => e.stopPropagation()}>
            <button className="wm-modal-close" onClick={() => setReview(null)}>
              <i className="bi bi-x-lg" />
            </button>
            <h2>Rate your experience</h2>
            <p className="text-muted">
              Booking #{review.id} with {review.worker_name} ({review.service_category})
            </p>
            <form onSubmit={submitReview}>
              <label>
                Rating
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value="5">★★★★★ (5 / 5) Excellent</option>
                  <option value="4">★★★★☆ (4 / 5) Good</option>
                  <option value="3">★★★☆☆ (3 / 5) Average</option>
                  <option value="2">★★☆☆☆ (2 / 5) Poor</option>
                  <option value="1">★☆☆☆☆ (1 / 5) Terrible</option>
                </select>
              </label>
              <label>
                Comment (optional)
                <textarea
                  rows="3"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details about the quality of service, punctuality, and satisfaction..."
                />
              </label>
              <button className="wm-btn wm-btn-primary">Submit Review</button>
            </form>
          </div>
        </div>
      )}

      {/* LIVE TRACKING MODAL */}
      {trackingBooking && (
        <LiveTrackingModal
          bookingId={trackingBooking.id}
          onClose={() => setTrackingBooking(null)}
        />
      )}

      {/* PAYMENT MODAL */}
      {paymentBooking && (
        <PaymentModal
          booking={paymentBooking}
          onConfirmPayment={handlePaymentConfirm}
          onClose={() => setPaymentBooking(null)}
          initialMethod="ONLINE"
        />
      )}

      {/* COMPLAINT MODAL */}
      {complaintBooking && (
        <ComplaintModal
          booking={complaintBooking}
          onClose={() => setComplaintBooking(null)}
          onSuccess={(msg) => {
            setNotice(msg);
            refreshBookings();
          }}
        />
      )}

      {/* MAP LOCATION PICKER MODAL */}
      {showMapPicker && (
        <MapLocationPickerModal
          initialCoords={coords}
          onConfirmLocation={({ address: pickedAddr, latitude, longitude }) => {
            setAddress(pickedAddr);
            setCoords({ latitude, longitude });
            setShowMapPicker(false);
            setNotice('Location updated from map selection.');
          }}
          onClose={() => setShowMapPicker(false)}
        />
      )}

      {/* AI CHATBOT ASSISTANT */}
      <AIChatBot
        onSelectService={(srv) => {
          setCategory(srv);
          setPage('find');
        }}
        onOpenFindWorkers={() => setPage('find')}
      />
    </DashboardLayout>
  );
}

function BookingRow({ booking: b }) {
  const isPaid = b.payment_status === 'PAID';
  const isCod = b.payment_method === 'COD';
  return (
    <div className="wm-booking-main">
      <div>
        <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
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
              <i className="bi bi-cash me-1"></i>COD
            </span>
          ) : (
            <span className="badge bg-warning-subtle text-warning border border-warning-subtle">
              <i className="bi bi-clock me-1"></i>Unpaid
            </span>
          )}
        </div>
        <p className="mb-1">
          {b.worker_name || b.customer_name || 'WorkMate booking'} · {b.service_address}
        </p>
        <small className="text-muted">
          <i className="bi bi-clock me-1"></i>
          {b.created_at ? new Date(b.created_at).toLocaleString() : ''}
          {b.transaction_id ? ` · Txn: ${b.transaction_id}` : ''}
        </small>
      </div>
      <Status value={b.status} />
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
