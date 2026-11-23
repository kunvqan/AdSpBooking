export const MAP_STYLE_URL =
  import.meta.env.VITE_MAP_STYLE_URL?.trim() ||
  'https://tiles.openfreemap.org/styles/liberty'

// Initial center near Ho Chi Minh City. MapLibre uses [longitude, latitude].
export const MAP_DEFAULT_CENTER: [number, number] = [106.75, 10.82]

export const MAP_DEFAULT_ZOOM = 11

// The form uses raster tiles/Leaflet so choosing a pin does not require WebGL.
export const LOCATION_TILE_URL =
  import.meta.env.VITE_LOCATION_TILE_URL?.trim() ||
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const LOCATION_TILE_ATTRIBUTION =
  import.meta.env.VITE_LOCATION_TILE_ATTRIBUTION?.trim() ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
