import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { trackBooking } from '../services/customerService';
import { updateWorkerLocation } from '../services/workerService';
import '../styles/Tracking.css';

// Default center: Kochi, Kerala
const KOCHI_DEFAULT_LAT = 9.9816;
const KOCHI_DEFAULT_LON = 76.2999;

export default function LiveTrackingModal({ bookingId, onClose, isWorker = false }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const workerMarkerRef = useRef(null);
  const customerMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const routeGlowRef = useRef(null);
  const lastSyncTimeRef = useRef(0);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncingGps, setSyncingGps] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [roadRoute, setRoadRoute] = useState(null);
  const [copyNotice, setCopyNotice] = useState('');
  const [autoBroadcast, setAutoBroadcast] = useState(isWorker);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);

  const createIcon = (type) => {
    const isWorkerPin = type === 'worker';
    return L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div class="tracking-pin ${isWorkerPin ? 'worker-pin' : 'customer-pin'}">
          <i class="bi ${isWorkerPin ? 'bi-person-badge-fill' : 'bi-geo-alt-fill'}"></i>
          <span class="pin-pulse"></span>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 40],
      popupAnchor: [0, -36],
    });
  };

  // Open Source Routing Machine (OSRM) driving route fetcher with timeout and fallback
  const fetchRoadRoute = useCallback(async (startLat, startLon, destLat, destLon) => {
    // If start and destination are virtually identical (< 30 meters), return direct point
    const distanceDiff = Math.abs(startLat - destLat) + Math.abs(startLon - destLon);
    if (distanceDiff < 0.0003) {
      return {
        latLngs: [[startLat, startLon], [destLat, destLon]],
        distanceKm: '0.0',
        durationMins: 0,
        isRealRoad: true,
        arrived: true,
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destLon},${destLat}?overview=full&geometries=geojson`;
      const res = await fetch(osrmUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error('OSRM non-200');
      const json = await res.json();
      if (json.code === 'Ok' && json.routes && json.routes.length > 0) {
        const primary = json.routes[0];
        const latLngs = primary.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
        const distKm = (primary.distance / 1000).toFixed(1);
        const mins = Math.max(1, Math.round(primary.duration / 60));
        return {
          latLngs,
          distanceKm: distKm,
          durationMins: mins,
          isRealRoad: true,
          arrived: false,
        };
      }
    } catch {
      // Calculate Haversine direct fallback
      const R = 6371;
      const dLat = ((destLat - startLat) * Math.PI) / 180;
      const dLon = ((destLon - startLon) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((startLat * Math.PI) / 180) *
          Math.cos((destLat * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const dist = (R * c).toFixed(1);
      return {
        latLngs: [[startLat, startLon], [destLat, destLon]],
        distanceKm: dist,
        durationMins: Math.max(1, Math.round((Number(dist) / 25) * 60)),
        isRealRoad: false,
        arrived: false,
      };
    }
    return null;
  }, []);

  const loadTracking = useCallback(async () => {
    try {
      const res = await trackBooking(bookingId);
      setData(res);
      setError('');
      return res;
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to retrieve live coordinates.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  // Initial load and periodic polling (4s for near real-time updates)
  useEffect(() => {
    loadTracking();
    const timer = setInterval(() => {
      loadTracking();
    }, 4000);
    return () => clearInterval(timer);
  }, [loadTracking]);

  // Leaflet map invalidation on modal layout
  useEffect(() => {
    const t1 = setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 150);
    const t2 = setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 450);
    const handleResize = () => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    };
    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Continuous live GPS watchPosition for worker
  useEffect(() => {
    if (!isWorker || !autoBroadcast || !navigator.geolocation) return;

    let watchId = null;
    try {
      watchId = navigator.geolocation.watchPosition(
        async (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          setGpsAccuracy(Math.round(accuracy));

          // Throttle server updates to at most once every 5 seconds
          const now = Date.now();
          if (now - lastSyncTimeRef.current >= 5000) {
            lastSyncTimeRef.current = now;
            try {
              await updateWorkerLocation(latitude, longitude);
            } catch {
              // Silently handle background sync retry
            }
          }

          // Smoothly update local worker pin on map immediately
          if (workerMarkerRef.current) {
            workerMarkerRef.current.setLatLng([latitude, longitude]);
          }
        },
        (err) => {
          console.warn('Live GPS watch notice:', err.message);
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 25000 }
      );
    } catch (e) {
      console.warn('Geolocation watchPosition unavailable:', e);
    }

    return () => {
      if (watchId != null && navigator.geolocation?.clearWatch) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isWorker, autoBroadcast]);

  // Map initialization & updates
  useEffect(() => {
    if (!data || !mapContainerRef.current) return;

    const cLat = data.customer?.latitude != null ? Number(data.customer.latitude) : KOCHI_DEFAULT_LAT;
    const cLon = data.customer?.longitude != null ? Number(data.customer.longitude) : KOCHI_DEFAULT_LON;
    let wLat = data.worker?.latitude != null ? Number(data.worker.latitude) : (cLat + 0.012);
    let wLon = data.worker?.longitude != null ? Number(data.worker.longitude) : (cLon + 0.009);

    // If identical coordinates (e.g. testing locally on same device), visually offset worker pin slightly
    // so both pins are visible to user and don't completely overlap
    const isVirtuallySame = Math.abs(wLat - cLat) < 0.0002 && Math.abs(wLon - cLon) < 0.0002;
    const displayWLat = isVirtuallySame ? wLat + 0.00035 : wLat;
    const displayWLon = isVirtuallySame ? wLon + 0.00035 : wLon;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false,
      }).setView([(cLat + displayWLat) / 2, (cLon + displayWLon) / 2], 14);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      // Customer marker
      const custPopup = isWorker
        ? `<b>Customer: ${data.customer?.name || 'Customer'}</b><br>${data.service_address || 'Service Location'}<br>${data.customer?.phone ? `📞 ${data.customer.phone}` : ''}`
        : `<b>Service Location (You)</b><br>${data.service_address || 'Customer Address'}`;

      customerMarkerRef.current = L.marker([cLat, cLon], { icon: createIcon('customer') })
        .addTo(map)
        .bindPopup(custPopup);

      // Worker marker
      const workerPopup = isWorker
        ? `<b>Your Current Location (Worker)</b><br>Status: ${data.status}`
        : `<b>Worker: ${data.worker?.name || 'Professional'}</b><br>Status: ${data.status}`;

      workerMarkerRef.current = L.marker([displayWLat, displayWLon], { icon: createIcon('worker') })
        .addTo(map)
        .bindPopup(workerPopup);

      // Road glow polyline (outer halo)
      routeGlowRef.current = L.polyline([[displayWLat, displayWLon], [cLat, cLon]], {
        color: '#818cf8',
        weight: 9,
        opacity: 0.45,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      // Main street polyline connecting worker and customer
      routeLineRef.current = L.polyline([[displayWLat, displayWLon], [cLat, cLon]], {
        color: '#4338ca',
        weight: 5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      mapInstanceRef.current = map;

      // Fit bounds safely with maxZoom to prevent blank/gray tiles on close pins
      if (isVirtuallySame) {
        map.setView([cLat, cLon], 15);
      } else {
        const group = L.featureGroup([customerMarkerRef.current, workerMarkerRef.current]);
        map.fitBounds(group.getBounds().pad(0.3), { maxZoom: 15, padding: [40, 40] });
      }

      setTimeout(() => {
        map.invalidateSize();
      }, 200);
    } else {
      // Update existing markers
      if (workerMarkerRef.current) {
        workerMarkerRef.current.setLatLng([displayWLat, displayWLon]);
      }
      if (customerMarkerRef.current) {
        customerMarkerRef.current.setLatLng([cLat, cLon]);
      }
    }

    // Fetch live best driving road route from OSRM
    fetchRoadRoute(wLat, wLon, cLat, cLon).then((routeInfo) => {
      if (routeInfo && routeInfo.latLngs && routeInfo.latLngs.length > 0) {
        setRoadRoute(routeInfo);
        if (routeLineRef.current) {
          routeLineRef.current.setLatLngs(routeInfo.latLngs);
        }
        if (routeGlowRef.current) {
          routeGlowRef.current.setLatLngs(routeInfo.latLngs);
        }
        if (mapInstanceRef.current && !isVirtuallySame) {
          const bounds = L.latLngBounds(routeInfo.latLngs);
          mapInstanceRef.current.fitBounds(bounds.pad(0.25), { maxZoom: 15, padding: [40, 40] });
        }
      } else {
        // Fallback to straight connection
        if (routeLineRef.current) {
          routeLineRef.current.setLatLngs([[displayWLat, displayWLon], [cLat, cLon]]);
        }
        if (routeGlowRef.current) {
          routeGlowRef.current.setLatLngs([[displayWLat, displayWLon], [cLat, cLon]]);
        }
      }
    });
  }, [data, isWorker, fetchRoadRoute]);

  // Clean up map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync real device GPS for worker manually
  const syncWorkerDeviceGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setSyncingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGpsAccuracy(Math.round(accuracy));
        try {
          await updateWorkerLocation(latitude, longitude);
          await loadTracking();
          setError('');
        } catch {
          setError('Unable to sync device GPS with server.');
        } finally {
          setSyncingGps(false);
        }
      },
      (err) => {
        setError(`GPS notice: ${err.message}. Using current route coordinates.`);
        setSyncingGps(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );
  };

  // Live simulation: advance worker closer to customer
  const simulateMovement = async () => {
    if (!data) return;
    setSimulating(true);
    const cLat = data.customer?.latitude != null ? Number(data.customer.latitude) : KOCHI_DEFAULT_LAT;
    const cLon = data.customer?.longitude != null ? Number(data.customer.longitude) : KOCHI_DEFAULT_LON;
    const currentWLat = data.worker?.latitude != null ? Number(data.worker.latitude) : (cLat + 0.012);
    const currentWLon = data.worker?.longitude != null ? Number(data.worker.longitude) : (cLon + 0.009);

    // If worker and customer are at identical coordinates (local machine testing),
    // start the worker 1.2 km away so the user can visibly watch the simulated journey!
    const isAtDestination = Math.abs(currentWLat - cLat) < 0.0003 && Math.abs(currentWLon - cLon) < 0.0003;
    let baseWLat = currentWLat;
    let baseWLon = currentWLon;
    if (isAtDestination) {
      baseWLat = cLat + 0.012;
      baseWLon = cLon + 0.009;
    }

    // Step 28% closer to customer destination
    const newLat = baseWLat + (cLat - baseWLat) * 0.28;
    const newLon = baseWLon + (cLon - baseWLon) * 0.28;

    try {
      if (isWorker) {
        await updateWorkerLocation(newLat, newLon);
      }
      // Update local state directly for immediate visual responsiveness
      setData((prev) => ({
        ...prev,
        worker: { ...prev.worker, latitude: newLat, longitude: newLon },
        distance_km: Math.max(0.1, Number((prev.distance_km ? prev.distance_km * 0.72 : 1.2).toFixed(2))),
        eta_minutes: Math.max(1, Math.round((prev.eta_minutes || 6) * 0.72)),
      }));
    } catch {
      // local update fallback
    } finally {
      setTimeout(() => setSimulating(false), 500);
    }
  };

  const getStageClass = (stage) => {
    const order = ['PENDING', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED'];
    const curIndex = order.indexOf(data?.status || 'PENDING');
    const stageIndex = order.indexOf(stage);
    if (stageIndex < curIndex) return 'step-done';
    if (stageIndex === curIndex) return 'step-active';
    return 'step-pending';
  };

  const cLat = data?.customer?.latitude != null ? Number(data.customer.latitude) : KOCHI_DEFAULT_LAT;
  const cLon = data?.customer?.longitude != null ? Number(data.customer.longitude) : KOCHI_DEFAULT_LON;
  const wLat = data?.worker?.latitude != null ? Number(data.worker.latitude) : (cLat + 0.012);
  const wLon = data?.worker?.longitude != null ? Number(data.worker.longitude) : (cLon + 0.009);

  // Reliable turn-by-turn driving navigation URL
  const openGoogleMapsRoute = () => {
    const originParam = (wLat != null && wLon != null) ? `origin=${wLat},${wLon}&` : '';
    const url = `https://www.google.com/maps/dir/?api=1&${originParam}destination=${cLat},${cLon}&travelmode=driving&dir_action=navigate`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const copyCoordinates = () => {
    const text = `${cLat}, ${cLon}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopyNotice('Coordinates Copied!');
      setTimeout(() => setCopyNotice(''), 2500);
    }
  };

  const isArrived = Math.abs(wLat - cLat) < 0.0003 && Math.abs(wLon - cLon) < 0.0003;

  return (
    <div className="wm-modal-overlay" onClick={onClose}>
      <div className="wm-tracking-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="wm-tracking-header">
          <div className="tracking-title-wrap">
            <span className="live-pulse-badge">
              <span className="live-dot"></span>{' '}
              {isWorker ? 'LIVE GPS WORKER DISPATCH' : 'LIVE GPS TRACKING'}
            </span>
            <h3>
              {isWorker
                ? `Navigating to Customer Destination`
                : `${data?.service_category || 'Service'} • Live Worker Location`}
            </h3>
          </div>
          <button type="button" className="wm-close-btn" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        {error && (
          <div className="alert alert-warning py-2 mx-3 mb-0">
            <i className="bi bi-exclamation-triangle-fill me-2"></i>
            {error}
          </div>
        )}

        {/* Status Lifecycle Stepper */}
        <div className="wm-tracking-stepper">
          <div className={`track-step ${getStageClass('ACCEPTED')}`}>
            <div className="step-circle"><i className="bi bi-check2"></i></div>
            <span>Accepted</span>
          </div>
          <div className="track-line"></div>
          <div className={`track-step ${getStageClass('ON_THE_WAY')}`}>
            <div className="step-circle"><i className="bi bi-bicycle"></i></div>
            <span>On the Way</span>
          </div>
          <div className="track-line"></div>
          <div className={`track-step ${getStageClass('IN_PROGRESS')}`}>
            <div className="step-circle"><i className="bi bi-tools"></i></div>
            <span>In Progress</span>
          </div>
          <div className="track-line"></div>
          <div className={`track-step ${getStageClass('COMPLETED')}`}>
            <div className="step-circle"><i className="bi bi-flag-fill"></i></div>
            <span>Completed</span>
          </div>
        </div>

        {/* Live Best Route Top Indicator Bar */}
        <div className="bg-light border-top border-bottom px-3 py-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {isArrived ? (
              <span className="badge bg-success d-inline-flex align-items-center gap-1 fs-6">
                <i className="bi bi-check-circle-fill"></i> Arrived at Customer Location
              </span>
            ) : (
              <span className={`badge ${roadRoute?.isRealRoad ? 'bg-success' : 'bg-primary'} d-inline-flex align-items-center gap-1`}>
                <i className="bi bi-signpost-2-fill"></i>
                {roadRoute?.isRealRoad ? 'Real Street Route' : 'GPS Route'}
              </span>
            )}
            <span className="fw-bold text-dark fs-6">
              {isArrived ? '0.0 km' : roadRoute?.distanceKm ? `${roadRoute.distanceKm} km` : data?.distance_km != null ? `${data.distance_km} km` : 'Calculating…'}
            </span>
            {!isArrived && (
              <span className="text-muted small">
                · ~{roadRoute?.durationMins || data?.eta_minutes || 5} mins drive time
              </span>
            )}
            {gpsAccuracy && (
              <span className="badge bg-secondary-subtle text-secondary small">
                <i className="bi bi-reception-4 me-1"></i>GPS ±{gpsAccuracy}m
              </span>
            )}
          </div>
          <div className="d-flex align-items-center gap-2">
            {isWorker && (
              <button
                type="button"
                className={`btn btn-sm ${autoBroadcast ? 'btn-success' : 'btn-outline-secondary'} py-1 px-2 fw-semibold d-flex align-items-center gap-1`}
                onClick={() => setAutoBroadcast(!autoBroadcast)}
                title="Toggle real-time automatic GPS broadcasting"
              >
                <i className="bi bi-broadcast"></i> {autoBroadcast ? 'Auto-GPS Active' : 'Auto-GPS Paused'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-outline-success fw-bold d-flex align-items-center gap-1"
              onClick={openGoogleMapsRoute}
              title="Launch live turn-by-turn driving directions in Google Maps"
            >
              <i className="bi bi-cursor-fill"></i> Google Maps
            </button>
          </div>
        </div>

        {/* Interactive Map */}
        <div className="wm-map-container" ref={mapContainerRef}>
          {loading && (
            <div className="map-loader">
              <div className="spinner-border text-primary" role="status"></div>
              <span>Connecting to GPS satellites…</span>
            </div>
          )}
        </div>

        {/* Information Grid Footer */}
        <div className="wm-tracking-footer">
          <div className="tracking-info-grid">
            {isWorker ? (
              <div className="tracking-info-card">
                <div className="info-icon bg-indigo-light text-primary">
                  <i className="bi bi-person-circle"></i>
                </div>
                <div>
                  <small className="text-muted d-block">Customer Destination</small>
                  <strong>{data?.customer?.name || 'Customer'}</strong>
                  {data?.customer?.phone && (
                    <a
                      href={`tel:${data.customer.phone}`}
                      className="d-block small text-primary text-decoration-none fw-semibold"
                    >
                      <i className="bi bi-telephone-fill me-1"></i>
                      {data.customer.phone}
                    </a>
                  )}
                  <span
                    className="d-block small text-muted text-truncate"
                    style={{ maxWidth: '220px' }}
                    title={data?.service_address}
                  >
                    <i className="bi bi-geo-alt me-1"></i>
                    {data?.service_address || 'Customer Location'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="tracking-info-card">
                <div className="info-icon bg-indigo-light text-primary">
                  <i className="bi bi-person-fill"></i>
                </div>
                <div>
                  <small className="text-muted d-block">Assigned Worker</small>
                  <strong>{data?.worker?.name || 'Professional'}</strong>
                  {data?.worker?.phone && (
                    <a
                      href={`tel:${data.worker.phone}`}
                      className="d-block small text-primary text-decoration-none fw-semibold"
                    >
                      <i className="bi bi-telephone-fill me-1"></i>
                      {data.worker.phone}
                    </a>
                  )}
                  <span className="d-block small text-muted">
                    <i className="bi bi-briefcase me-1"></i>
                    {data?.service_category}
                  </span>
                </div>
              </div>
            )}

            <div className="tracking-info-card">
              <div className="info-icon bg-sky-light text-info">
                <i className="bi bi-pin-map-fill"></i>
              </div>
              <div>
                <small className="text-muted d-block">
                  {isWorker ? 'Road Distance to Customer' : 'Worker Distance (Road)'}
                </small>
                <strong className="text-primary">
                  {isArrived ? 'Arrived (0.0 km)' : roadRoute?.distanceKm ? `${roadRoute.distanceKm} km away` : data?.distance_km != null ? `${data.distance_km} km away` : 'Calculating…'}
                </strong>
                <span className="d-block small text-success fw-semibold">
                  <i className="bi bi-clock-history me-1"></i>
                  ETA: {isArrived ? 'On Site' : `~${roadRoute?.durationMins || data?.eta_minutes || 5} mins drive`}
                </span>
              </div>
            </div>

            <div className="tracking-info-card">
              <div className="info-icon bg-emerald-light text-success">
                <i className="bi bi-wallet2"></i>
              </div>
              <div>
                <small className="text-muted d-block">Payment & Amount</small>
                <strong>
                  ₹{data?.amount || 299} ({data?.payment_method === 'ONLINE' ? 'Online' : 'Cash'})
                </strong>
                <span
                  className={`badge ${data?.payment_status === 'PAID' ? 'bg-success' : 'bg-warning text-dark'} ms-1`}
                >
                  {data?.payment_status || 'PENDING'}
                </span>
              </div>
            </div>
          </div>

          <div className="tracking-action-bar">
            <button
              type="button"
              className="btn btn-success btn-sm d-flex align-items-center gap-1 fw-bold shadow-sm"
              onClick={openGoogleMapsRoute}
              title="Open direct turn-by-turn navigation in Google Maps"
            >
              <i className="bi bi-cursor-fill"></i> Google Maps Route
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1"
              onClick={copyCoordinates}
              title="Copy destination latitude and longitude to clipboard"
            >
              <i className="bi bi-clipboard"></i> {copyNotice || 'Copy Coordinates'}
            </button>
            {isWorker && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1"
                onClick={syncWorkerDeviceGps}
                disabled={syncingGps}
                title="Send current device GPS coordinates to server"
              >
                <i className="bi bi-geo-fill text-danger"></i>
                {syncingGps ? 'Locating…' : 'Sync Device GPS'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline-primary btn-sm d-flex align-items-center gap-2"
              onClick={simulateMovement}
              disabled={simulating}
              title={
                isWorker
                  ? 'Simulate worker approaching customer location'
                  : 'Simulate worker movement closer to your destination'
              }
            >
              <i className="bi bi-arrow-repeat"></i>
              {simulating
                ? 'Updating Route…'
                : isWorker
                ? (isArrived ? 'Simulate Approach (1.5 km)' : 'Simulate Driving Closer')
                : 'Simulate Live Movement'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm d-flex align-items-center gap-2"
              onClick={loadTracking}
            >
              <i className="bi bi-arrow-clockwise"></i> Refresh GPS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
