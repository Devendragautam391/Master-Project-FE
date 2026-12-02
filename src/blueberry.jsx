import { useContext, useEffect, useState } from 'react';
import { Popup } from 'maplibre-gl';
import UserContext from './components/userContext.jsx';
import { berryStatusExpiresAt, fetchBerryStatuses, readBerryStatuses } from './savedPlaces.jsx';
const SOURCE = 'bilberry-observations', LAYER = 'bilberry-points';
const EVENTS = ['berry_status_updated', 'storage'];
const element = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const observationId = (feature = {}) => { const [lng = 0, lat = 0] = feature.geometry?.coordinates || []; return String(feature.properties?.id || `FIN-BIO-${Number(lat).toFixed(5)}-${Number(lng).toFixed(5)}`); };
const statusDateTime = (status) => status?.savedAt ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(status.savedAt)) : (status?.updatedAt || '').replace(/:\d{2}$/, '');
const pointPaint = (berryColor) => ({ 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2.5, 7, 4.5, 11, 7, 15, 10], 'circle-color': ['match', ['get', 'statusOption'], 'empty at all', '#ef4444', 'available few', '#facc15', 'available plenty', '#22c55e', berryColor], 'circle-stroke-color': '#dbeafe', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 10, 1.5], 'circle-opacity': 0.88 });
const statusFeatures = (geojson, statuses, now) => ({ ...geojson, features: geojson.features.filter((f) => f?.geometry?.type === 'Point' && f.geometry.coordinates?.length >= 2).map((f) => { const status = statuses[observationId(f)]; return { ...f, properties: { ...f.properties, statusOption: status?.statusOption && berryStatusExpiresAt(status) > now ? status.statusOption : '' } }; }) });
const tooltip = (status) => { const content = element('div'); content.className = 'observation-hover-tooltip'; content.append(element('span', status.statusOption), element('small', statusDateTime(status) || status.observedDate || '')); return content; };
const bindHandlers = (map, handlers, method) => handlers.forEach(([event, handler]) => map[method](event, LAYER, handler));
export function BlueberryControl({ isChecked, onChange }) {
  return <label className="weather-control map-toggle flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white transition"><input type="checkbox" checked={isChecked} onChange={onChange} className="w-3.5 h-3.5 rounded accent-purple-600 cursor-pointer" /><span>Show Blueberry</span></label>;
}
export default function Blueberry({ map, geojson, berryColor = '#2563eb', showLayer = true, onSelectFeature }) {
  const { user } = useContext(UserContext);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    EVENTS.forEach((event) => window.addEventListener(event, refresh));
    if (user) fetchBerryStatuses(user).catch((error) => console.warn('Failed to load berry statuses:', error));
    return () => EVENTS.forEach((event) => window.removeEventListener(event, refresh));
  }, [user]);
  useEffect(() => {
    if (!map) return;
    let popup, expiryTimer;
    const clearPopup = () => { popup?.remove(); popup = null; };
    const handlers = [
      ['click', (e) => { clearPopup(); if (e.features?.[0]) onSelectFeature?.(e.features[0]); }],
      ['mouseenter', (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const feature = e.features?.[0];
        if (!feature?.geometry?.coordinates?.length) return;
        const status = readBerryStatuses(user)[observationId(feature)];
        const expiresAt = berryStatusExpiresAt(status);
        if (!status?.statusOption || expiresAt === null || expiresAt <= Date.now()) return;
        clearPopup();
        popup = new Popup({ closeButton: false, closeOnClick: false, offset: 10, className: 'observation-hover-popup' })
          .setLngLat(feature.geometry.coordinates).setDOMContent(tooltip(status)).addTo(map);
      }],
      ['mouseleave', () => { map.getCanvas().style.cursor = ''; clearPopup(); }],
    ];
    const clearLayer = () => {
      window.clearTimeout(expiryTimer); bindHandlers(map, handlers, 'off'); clearPopup();
      if (map.getLayer(LAYER)) map.removeLayer(LAYER);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    };
    const update = () => {
      clearLayer();
      if (!showLayer || !geojson?.features?.length) return;
      try {
        const statuses = readBerryStatuses(user), now = Date.now();
        const nextExpiry = Object.values(statuses).reduce((next, status) => {
          const expiry = berryStatusExpiresAt(status);
          return expiry > now && expiry < next ? expiry : next;
        }, Infinity);
        if (nextExpiry < Infinity) expiryTimer = window.setTimeout(() => setVersion((value) => value + 1), nextExpiry - now);
        map.addSource(SOURCE, { type: 'geojson', data: statusFeatures(geojson, statuses, now), cluster: false });
        map.addLayer({ id: LAYER, type: 'circle', source: SOURCE, paint: pointPaint(berryColor) });
        bindHandlers(map, handlers, 'on');
      } catch (error) { console.warn('Failed to render blueberry observations:', error); }
    };
    map.on('style.load', update);
    if (map.isStyleLoaded()) update();
    return () => { map.off('style.load', update); clearLayer(); };
  }, [map, geojson, berryColor, showLayer, onSelectFeature, user, version]);
  return null;
}
