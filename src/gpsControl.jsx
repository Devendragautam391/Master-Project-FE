import { useEffect, useRef, useState } from 'react';
import { Marker } from 'maplibre-gl';
export default function GpsControl({ map }) {
  const [active, setActive] = useState(false);
  const markerRef = useRef(null);
  useEffect(() => () => {
    markerRef.current?.remove();
    markerRef.current = null;
  }, [map]);
  const placeLocation = (lng, lat) => {
    if (!map) return;
    setActive(true);
    map.setMaxBounds(null);
    map.stop();
    if (!markerRef.current) {
      const el = document.createElement('div');
      el.className = 'gps-location-marker cursor-grab active:cursor-grabbing';
      el.innerHTML = '<span class="gps-location-pulse"></span><span class="gps-location-core"><span class="gps-location-center"></span></span>';
      markerRef.current = new Marker({ element: el, draggable: true, anchor: 'center' }).setLngLat([lng, lat]).addTo(map);
    } else markerRef.current.setLngLat([lng, lat]);
    map.flyTo({ center: [lng, lat], zoom: 13, essential: true, duration: 1500 });
  };
  const handleClick = () => {
    if (!navigator.geolocation) return;
    const locate = (p) => placeLocation(p.coords.longitude, p.coords.latitude);
    navigator.geolocation.getCurrentPosition(
      locate,
      (err) => err.code === err.PERMISSION_DENIED
        ? console.warn('GPS location error:', err.message)
        : navigator.geolocation.getCurrentPosition(locate, (fallbackErr) => console.warn('GPS location error:', fallbackErr.message), { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };
  return (
    <button type="button" onClick={handleClick} className={`absolute top-19.5 right-2.5 z-20 w-7.25 h-7.25 bg-white hover:bg-slate-50 rounded-md shadow-md border border-slate-300/90 flex items-center justify-center transition cursor-pointer active:scale-95 shrink-0 ${active ? 'ring-2 ring-orange-500/70 shadow-orange-500/20' : ''}`} title="GPS Location" aria-label="Show my location" aria-pressed={active}>
      <svg viewBox="0 0 24 24" className="w-4 h-4">
        <defs>
          <linearGradient id="gpsMixArrow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" /><stop offset="50%" stopColor="#9333ea" /><stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <polygon points="3 11 22 2 13 21 11 13 3 11" fill="url(#gpsMixArrow)" stroke="url(#gpsMixArrow)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </button>
  ); }
