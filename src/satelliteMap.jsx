export const NLS_SATELLITE_TILE_URL = `${import.meta.env.DEV ? '' : import.meta.env['VITE_API_URL']}/api/maps/satellite/{z}/{y}/{x}.jpg`;
export function getSatelliteStyle() {
  return {
    version: 8,
    sources: {
      'satellite-source': {
        type: 'raster',
        tiles: [NLS_SATELLITE_TILE_URL],
        tileSize: 256,
        maxzoom: 18,
        attribution:
          '&copy; <a href="https://www.maanmittauslaitos.fi/en" target="_blank" rel="noreferrer">National Land Survey of Finland (NLS Ortokuva)</a>',
      }},
    layers: [ {
        id: 'satellite-layer',
        type: 'raster',
        source: 'satellite-source'
    } ],
  } }
export default function SatelliteMap({ isChecked, onChange }) {
  return (
    <label className="weather-control map-toggle flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white transition">
      <input
        type="checkbox"
        checked={isChecked}
        onChange={onChange}
        className="w-3.5 h-3.5 rounded accent-blue-500 cursor-pointer"/>
      <span>Satellite View</span>
    </label>
  ) }
