const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const getTileConfiguration = () => {
  const tileUrl = import.meta.env.VITE_MAP_TILE_URL?.trim();
  const tileAttribution = import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim();

  if (Boolean(tileUrl) !== Boolean(tileAttribution)) {
    throw new Error('Configure both VITE_MAP_TILE_URL and VITE_MAP_TILE_ATTRIBUTION.');
  }

  return {
    url: tileUrl || DEFAULT_TILE_URL,
    attribution: tileAttribution || DEFAULT_TILE_ATTRIBUTION,
  };
};

export const tileConfiguration = getTileConfiguration();
