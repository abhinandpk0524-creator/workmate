import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import '../styles/MapPicker.css';

const DEFAULT_KOCHI_LAT = 9.9816;
const DEFAULT_KOCHI_LON = 76.2999;

export default function MapLocationPickerModal({
  initialCoords = null,
  onConfirmLocation,
  onClose,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const startLat = initialCoords?.latitude != null ? Number(initialCoords.latitude) : DEFAULT_KOCHI_LAT;
  const startLon = initialCoords?.longitude != null ? Number(initialCoords.longitude) : DEFAULT_KOCHI_LON;

  const [pickedCoords, setPickedCoords] = useState({ latitude: startLat, longitude: startLon });
  const [addressText, setAddressText] = useState('Acquiring location details…');
  const [loadingAddress, setLoadingAddress] = useState(false);

  const createPickerPinIcon = () => {
    return L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div class="tracking-pin customer-pin" style="background:#4f46e5; border-color:#ffffff;">
          <i class="bi bi-geo-alt-fill text-white"></i>
          <span class="pin-pulse"></span>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 40],
      popupAnchor: [0, -36],
    });
  };

  const reverseGeocode = useCallback(async (lat, lon) => {
    setLoadingAddress(true);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      if (resp.ok) {
        const data = await resp.json();
        if (data?.display_name) {
          setAddressText(data.display_name);
          setLoadingAddress(false);
          return;
        }
      }
    } catch {
      // fallback
    }
    setAddressText(`Selected Location (Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)})`);
    setLoadingAddress(false);
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false,
      }).setView([startLat, startLon], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      // Draggable Location Pin Marker
      const marker = L.marker([startLat, startLon], {
        icon: createPickerPinIcon(),
        draggable: true,
      }).addTo(map);

      marker.bindPopup('<b>Service Location Pin</b><br>Drag pin or click map to move').openPopup();

      // Drag event
      marker.on('dragend', (e) => {
        const latlng = e.target.getLatLng();
        setPickedCoords({ latitude: latlng.lat, longitude: latlng.lng });
        reverseGeocode(latlng.lat, latlng.lng);
      });

      // Map click event: click anywhere to move pin
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        setPickedCoords({ latitude: lat, longitude: lng });
        reverseGeocode(lat, lng);
      });

      markerRef.current = marker;
      mapInstanceRef.current = map;

      // Initial reverse geocode
      reverseGeocode(startLat, startLon);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [startLat, startLon, reverseGeocode]);

  // Jump to browser GPS
  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setPickedCoords({ latitude, longitude });
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([latitude, longitude], 16);
          markerRef.current.setLatLng([latitude, longitude]);
        }
        reverseGeocode(latitude, longitude);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleConfirm = () => {
    onConfirmLocation({
      address: addressText,
      latitude: pickedCoords.latitude,
      longitude: pickedCoords.longitude,
    });
    onClose();
  };

  return (
    <div className="map-picker-overlay" onClick={onClose}>
      <div className="map-picker-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="map-picker-header">
          <div className="map-picker-title-wrap">
            <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1 mb-1">
              <i className="bi bi-geo-alt-fill me-1"></i> Interactive Map Selector
            </span>
            <h4>Select Service Location on Map</h4>
            <small>Click anywhere on the map or drag the pin to your exact building or house</small>
          </div>
          <button type="button" className="wm-close-btn" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>

        {/* Map Canvas */}
        <div className="map-canvas-wrap">
          <div className="map-instruction-toast">
            <i className="bi bi-hand-index-thumb"></i> Click anywhere on the map to place your pin
          </div>

          <div className="map-floating-controls">
            <button
              type="button"
              className="map-floating-btn"
              onClick={handleLocateMe}
              title="Center map on your device GPS location"
            >
              <i className="bi bi-crosshair text-primary"></i> Locate Me
            </button>
          </div>

          <div className="map-picker-canvas" ref={mapContainerRef} />
        </div>

        {/* Footer Confirmation Bar */}
        <div className="map-picker-footer">
          <div className="map-selected-location-info">
            <span className="loc-label">
              <i className="bi bi-pin-map-fill me-1"></i> Selected Destination
            </span>
            <p className="loc-address">
              {loadingAddress ? (
                <span className="text-muted">
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Resolving street address…
                </span>
              ) : (
                addressText
              )}
            </p>
            <span className="loc-coords">
              GPS: {pickedCoords.latitude.toFixed(5)}, {pickedCoords.longitude.toFixed(5)}
            </span>
          </div>

          <div className="map-picker-actions">
            <button type="button" className="wm-btn wm-btn-light" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="wm-btn wm-btn-primary d-flex align-items-center gap-2"
              onClick={handleConfirm}
              disabled={loadingAddress}
            >
              <i className="bi bi-check2-circle fs-6"></i> Confirm This Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
