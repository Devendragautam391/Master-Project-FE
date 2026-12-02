import { useCallback, useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, NavigationControl, ScaleControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import TopoMap, { getTopographicStyle } from './topoMap.jsx';
import SatelliteMap, { getSatelliteStyle } from './satelliteMap.jsx';
import Blueberry, { BlueberryControl } from './blueberry.jsx';
import { Status } from './status.jsx';
import Places from './places.jsx';
import GpsControl from './gpsControl.jsx';
import SearchLocation from './searchLocation.jsx';
import Location from './location.jsx';
import Weather from './components/Weather.jsx';
import { LogOut, Sparkles } from 'lucide-react';

setWorkerUrl('/maplibre-gl-worker.mjs');
const BERRY = { id: 'MX.38622', color: '#2563eb' };
const Divider = ({ small = false }) => <div className={`${small ? 'h-4' : 'h-5'} w-px bg-white${small ? '' : ' shrink-0'}`} />;
function Dashboard({ user, onLogout }) {
  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const observationsRequestRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [baseMapMode, setBaseMapMode] = useState('satellite'), [showBerryLayer, setShowBerryLayer] = useState(true), [rawGeojson, setRawGeojson] = useState({ type: 'FeatureCollection', features: [] }), [isLoading, setIsLoading] = useState(true), [selectedFeature, setSelectedFeature] = useState(null);
  const getStyle = (mode) => /** @type {import('maplibre-gl').StyleSpecification} */ (mode === 'topographic' ? getTopographicStyle() : getSatelliteStyle());
  useEffect(() => {
    const onErr = (e) => { if (e?.message?.includes('could not be decoded') || e?.error?.name === 'InvalidStateError') e.preventDefault(); };
    const onRej = (e) => { if (e?.reason?.message?.includes('could not be decoded') || e?.reason?.name === 'InvalidStateError') e.preventDefault(); };
    window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onRej);
    return () => { window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); };
  }, []);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;
    const map = new MapLibreMap({
      container: mapContainer.current,
      /** @type {import('maplibre-gl').StyleSpecification} */
      style: /** @type {import('maplibre-gl').StyleSpecification} */ (getStyle(baseMapMode)),
      center: [26.0, 64.5], zoom: 4.9, minZoom: 3.8, maxZoom: 17,
      maxBounds: [[10.0, 54.0], [42.0, 75.0]], attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right'); map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.on('load', () => setMapReady(true));
    return () => { map.remove(); mapRef.current = null; setMapReady(false); };
  }, []);
  const loadObservations = useCallback(async () => {
    observationsRequestRef.current?.abort();
    const controller = new AbortController();
    observationsRequestRef.current = controller;
    setIsLoading(true);
    try {
      const res = await fetch(`${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/bilberry.geojson?${new URLSearchParams({ target: BERRY.id, limit: '5000' })}`, { signal: controller.signal });
      if (!res.ok) console.warn(`Unable to load berry observations (${res.status})`);
      else {
        const data = await res.json();
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) console.warn('Unable to load berry observations: invalid GeoJSON response');
        else setRawGeojson(data);
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.warn('Unable to load berry observations:', e);
        setRawGeojson({ type: 'FeatureCollection', features: [] });
      }
    } finally {
      if (observationsRequestRef.current === controller) {
        observationsRequestRef.current = null;
        setIsLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    const initialLoad = setTimeout(() => void loadObservations(), 0);
    return () => {
      clearTimeout(initialLoad);
      observationsRequestRef.current?.abort();
    };
  }, [loadObservations]);
  const handleBaseMapChange = (newMode) => {
    if (newMode === baseMapMode || !mapRef.current) return;
    setBaseMapMode(newMode);
    mapRef.current.setStyle(getStyle(newMode));
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans text-slate-100 flex flex-col select-none">
      <header className="dashboard-nav relative z-20 flex items-center justify-between px-3 py-2 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shadow-md gap-3">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-md flex items-center justify-center shadow-sm" style={{ backgroundColor: BERRY.color }}>
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <h1 className="text-sm sm:text-base font-semibold text-white tracking-tight">Blueberry Explorer in Finland</h1>
        </div><div className="welcome-pill hidden sm:block shrink-0">
          <span>Welcome</span>{' '}
          <strong>{user?.firstName || 'User'} {user?.lastName || ''}</strong>
        </div><SearchLocation map={mapRef.current} /><div className="observations-badge shrink-0">
          <span className="observations-dot" />
          <span>
            <strong>{isLoading ? '…' : rawGeojson.features.length.toLocaleString()}</strong>
            <small>Observations Displayed</small>
           </span>

        </div><button type="button" onClick={onLogout} className="weather-control logout-control px-4 py-2 rounded-lg bg-purple-950/70 border border-purple-400/80 text-slate-50 hover:bg-purple-700 font-semibold transition cursor-pointer shrink-0">
           <LogOut className="inline-block w-3.5 h-3.5 mr-1" />Logout
        </button>
      </header><div className="dashboard-nav weather-toolbar relative z-10 flex flex-nowrap items-center px-4 py-1.5 bg-slate-900/90 backdrop-blur-sm border-b border-slate-800/80 text-xs overflow-x-auto">
        <Weather />
        <Divider />
        <div className="toolbar-controls flex items-center gap-3">
          <Places />
          <Divider small />
          <TopoMap isChecked={baseMapMode === 'topographic'} onChange={(e) => handleBaseMapChange(e.target.checked ? 'topographic' : 'satellite')} />
          <Divider small />
          <SatelliteMap isChecked={baseMapMode === 'satellite'} onChange={(e) => handleBaseMapChange(e.target.checked ? 'satellite' : 'topographic')} />
          <Divider small />
          <BlueberryControl isChecked={showBerryLayer} onChange={(e) => setShowBerryLayer(e.target.checked)} />
        </div>
      </div>
      <div className="relative flex-1 w-full h-full overflow-hidden">
        <div ref={mapContainer} className="w-full h-full" role="application" aria-label="Map of Finland showing wild berry observations" />
        {mapReady && mapRef.current && (
          <Blueberry map={mapRef.current} geojson={rawGeojson} berryColor={BERRY.color} showLayer={showBerryLayer} onSelectFeature={setSelectedFeature} />
        )}
        <GpsControl map={mapRef.current} />
        <Location map={mapRef.current} />
        <Status selectedFeature={selectedFeature} onClose={() => setSelectedFeature(null)} map={mapRef.current} />
      </div>
    </div>
  );
}
export default Dashboard;
