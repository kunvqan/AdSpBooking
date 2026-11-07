export const MAP_STYLE_URL =
  import.meta.env.VITE_MAP_STYLE_URL?.trim() ||
  'https://tiles.openfreemap.org/styles/liberty'

// Initial center near Ho Chi Minh City. MapLibre uses [longitude, latitude].
export const MAP_DEFAULT_CENTER: [number, number] = [106.75, 10.82]

export const MAP_DEFAULT_ZOOM = 11
