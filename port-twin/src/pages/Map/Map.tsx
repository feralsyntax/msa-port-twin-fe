import { useEffect, useMemo, useState } from 'react';
import { divIcon } from 'leaflet';
import type { LatLngBoundsExpression, LatLngTuple } from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import { Link, useSearchParams } from 'react-router-dom';

import { BerthOperationalStatusEnum } from '../../api/models';
import type { Berth, VesselPosition, VesselResponse } from '../../api/models';
import ProvenanceBadge from '../../components/Common/ProvenanceBadge/ProvenanceBadge';
import ServerErrors from '../../components/errors/ServerErrors';
import { useGetAllBerths } from '../../hooks/berths/useGetAllBerths';
import { useGetAllVesselPositions } from '../../hooks/vessels/useGetAllVesselPositions';
import { useGetAllVessels } from '../../hooks/vessels/useGetAllVessels';
import { parseApiError } from '../../utils/apiError';
import { getDataProvenance } from '../../utils/dataProvenance';
import { formatVesselType } from '../../utils/formatVesselType';
import { routes } from '../../utils/routes';
import './Map.scss';
import 'leaflet/dist/leaflet.css';
import MarineFlowMapLayer from './MarineFlowMapLayer';
import MarineConditionsMapLayer from './MarineConditionsMapLayer';

const KILINDINI_CENTER: LatLngTuple = [-4.056, 39.638];
const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const DEFAULT_POSITION_STALE_AFTER_MINUTES = 30;

const getPositionStaleAfterMs = () => {
  const configuredMinutes = import.meta.env.VITE_VESSEL_POSITION_STALE_AFTER_MINUTES?.trim();
  if (!configuredMinutes) return DEFAULT_POSITION_STALE_AFTER_MINUTES * 60_000;

  const minutes = Number(configuredMinutes);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('VITE_VESSEL_POSITION_STALE_AFTER_MINUTES must be a positive number.');
  }

  return minutes * 60_000;
};

const POSITION_STALE_AFTER_MS = getPositionStaleAfterMs();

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

const tileConfiguration = getTileConfiguration();

const mapLayers = [
  { key: 'basemap', label: 'Basemap' },
  { key: 'berths', label: 'Berths' },
  { key: 'vessels', label: 'Vessels' },
  { key: 'marine-flow', label: 'Marine flow' },
  { key: 'marine-conditions', label: 'Marine conditions' },
] as const;

type MapLayerKey = (typeof mapLayers)[number]['key'];

const defaultLayers = new Set<MapLayerKey>(['basemap', 'berths', 'vessels']);

const statusColors: Record<Berth['status'], string> = {
  [BerthOperationalStatusEnum.active]: '#00d2c8',
  [BerthOperationalStatusEnum.inactive]: '#5f7688',
  [BerthOperationalStatusEnum.maintenance]: '#f5a623',
};

const isMapLayerKey = (value: string): value is MapLayerKey =>
  mapLayers.some((layer) => layer.key === value);

const isLocatedBerth = (berth: Berth): berth is Berth & { latitude: number; longitude: number } =>
  typeof berth.latitude === 'number' &&
  Number.isFinite(berth.latitude) &&
  berth.latitude >= -90 &&
  berth.latitude <= 90 &&
  typeof berth.longitude === 'number' &&
  Number.isFinite(berth.longitude) &&
  berth.longitude >= -180 &&
  berth.longitude <= 180;

const isLocatedVesselPosition = (
  position: VesselPosition,
): position is VesselPosition & { latitude: number; longitude: number } =>
  Number.isFinite(position.latitude) &&
  position.latitude >= -90 &&
  position.latitude <= 90 &&
  Number.isFinite(position.longitude) &&
  position.longitude >= -180 &&
  position.longitude <= 180;

const getLatestPositions = (positions: VesselPosition[]) => {
  const latestByVessel = new Map<string, VesselPosition>();

  for (const position of positions) {
    const latest = latestByVessel.get(position.vessel);
    if (!latest) {
      latestByVessel.set(position.vessel, position);
      continue;
    }

    const currentTime = Date.parse(position.recorded_at);
    const latestTime = Date.parse(latest.recorded_at);
    if (
      Number.isFinite(currentTime) &&
      (!Number.isFinite(latestTime) || currentTime > latestTime)
    ) {
      latestByVessel.set(position.vessel, position);
    }
  }

  return [...latestByVessel.values()];
};

const parseOptionalNumber = (value: string | null) => {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatPositionSpeed = (speed: string | null) => {
  const parsedSpeed = parseOptionalNumber(speed);
  return parsedSpeed === null ? 'Speed unavailable' : `${parsedSpeed.toFixed(1)} kn`;
};

const formatPositionCourse = (course: string | null) => {
  const parsedCourse = parseOptionalNumber(course);
  return parsedCourse === null ? 'Course unavailable' : `${parsedCourse.toFixed(1)}°`;
};

const formatPositionTime = (recordedAt: string) => {
  const timestamp = Date.parse(recordedAt);
  if (!Number.isFinite(timestamp)) return 'Update time unavailable';

  return `${new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(timestamp)} UTC`;
};

const isStalePosition = (position: VesselPosition, now = Date.now()) => {
  const recordedAt = Date.parse(position.recorded_at);
  return !Number.isFinite(recordedAt) || now - recordedAt > POSITION_STALE_AFTER_MS;
};

const createVesselIcon = (position: VesselPosition, now: number) => {
  const course = parseOptionalNumber(position.course_over_ground);
  const rotation = course === null ? '' : `transform: rotate(${course}deg);`;
  const staleClass = isStalePosition(position, now) ? ' map-vessel-marker--stale' : '';

  return divIcon({
    className: 'map-vessel-icon',
    html: `<span class="map-vessel-marker${staleClass}" aria-hidden="true"><svg viewBox="0 0 28 34" style="${rotation}"><path d="M14 1 25 31 14 25 3 31 14 1Z" /></svg></span>`,
    iconSize: [28, 34],
    iconAnchor: [14, 17],
  });
};

const formatDimension = (value: string | null) => {
  const measurement = parseOptionalNumber(value);
  return measurement === null ? 'Not reported' : `${measurement.toFixed(1)} m`;
};

const getVesselPositionProvenance = (position: VesselPosition) =>
  getDataProvenance(position) === 'historical' ? 'historical' : 'simulated';

const VesselInspector = ({
  position,
  vessel,
  now,
  onClose,
}: {
  position: VesselPosition;
  vessel: VesselResponse | undefined;
  now: number;
  onClose: () => void;
}) => {
  const provenance = getVesselPositionProvenance(position);
  const vesselName = vessel?.name ?? `Unmatched vessel · ${position.vessel.slice(0, 8)}`;
  const stale = isStalePosition(position, now);

  return (
    <aside className="map-vessel-inspector" aria-label="Vessel position details">
      <header className="map-vessel-inspector__header">
        <div>
          <h2>{vesselName}</h2>
          <ProvenanceBadge value={provenance} />
        </div>
        <button type="button" aria-label="Close vessel details" onClick={onClose}>
          ×
        </button>
      </header>
      {stale && <p className="map-vessel-inspector__stale">Stale position</p>}
      <dl className="map-vessel-inspector__details">
        <div>
          <dt>Speed</dt>
          <dd>{formatPositionSpeed(position.speed_over_ground)}</dd>
        </div>
        <div>
          <dt>Course</dt>
          <dd>{formatPositionCourse(position.course_over_ground)}</dd>
        </div>
        <div>
          <dt>Last update</dt>
          <dd>
            <time dateTime={position.recorded_at}>{formatPositionTime(position.recorded_at)}</time>
          </dd>
        </div>
        <div>
          <dt>Vessel type</dt>
          <dd>{vessel ? formatVesselType(vessel.vessel_type) : 'Vessel record unavailable'}</dd>
        </div>
        <div>
          <dt>Length overall</dt>
          <dd>{vessel ? formatDimension(vessel.length_overall) : 'Not available'}</dd>
        </div>
        <div>
          <dt>Width</dt>
          <dd>{vessel ? formatDimension(vessel.width) : 'Not available'}</dd>
        </div>
        <div>
          <dt>Draft</dt>
          <dd>{vessel ? formatDimension(vessel.draft) : 'Not available'}</dd>
        </div>
      </dl>
      {vessel ? (
        <Link className="map-vessel-inspector__link" to={routes.vesselDetails(vessel.id)}>
          View vessel details
        </Link>
      ) : (
        <p className="map-vessel-inspector__unmatched">
          No matching vessel record was returned, so its detail page is unavailable.
        </p>
      )}
    </aside>
  );
};

const formatStatus = (status: Berth['status']) =>
  status.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const parseEnabledLayers = (searchParams: URLSearchParams): Set<MapLayerKey> => {
  if (!searchParams.has('layers')) return new Set(defaultLayers);

  return new Set((searchParams.get('layers') ?? '').split(',').filter(isMapLayerKey));
};

const MapControls = ({ berthBounds }: { berthBounds: LatLngBoundsExpression | null }) => {
  const map = useMap();
  const centerHarbour = () => map.flyTo(KILINDINI_CENTER, map.getZoom());
  const fitBerths = () => {
    if (berthBounds) {
      map.fitBounds(berthBounds, { padding: [56, 56], maxZoom: 16, animate: false });
      if (!map.getBounds().contains(berthBounds)) {
        map.zoomOut(1, { animate: false });
      }
    } else {
      centerHarbour();
    }
  };

  return (
    <div
      className="map-controls"
      aria-label="Map controls"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="map-control map-control--compass"
        title="Center Kilindini Harbour; the map is north-up"
        aria-label="Center Kilindini Harbour; map is north-up"
        onClick={centerHarbour}
      >
        <span aria-hidden="true">N</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 7.5 13l4.5-2 4.5 2L12 2Z" />
          <path d="m7.5 13 4.5 9 4.5-9" />
        </svg>
      </button>
      <button
        type="button"
        className="map-control"
        title="Zoom in"
        aria-label="Zoom in"
        onClick={() => map.zoomIn()}
      >
        +
      </button>
      <button
        type="button"
        className="map-control"
        title="Zoom out"
        aria-label="Zoom out"
        onClick={() => map.zoomOut()}
      >
        −
      </button>
      <button
        type="button"
        className="map-control"
        title="Fit map to berth markers"
        aria-label="Fit map to berth markers"
        onClick={fitBerths}
      >
        ⛶
      </button>
    </div>
  );
};

export default function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const berthsQuery = useGetAllBerths();
  const enabledLayers = useMemo(() => parseEnabledLayers(searchParams), [searchParams]);
  const vesselsLayerEnabled = enabledLayers.has('vessels');
  const vesselPositionsQuery = useGetAllVesselPositions(vesselsLayerEnabled);
  const vesselsQuery = useGetAllVessels(vesselsLayerEnabled);
  const berths = useMemo(() => berthsQuery.data ?? [], [berthsQuery.data]);
  const positions = useMemo(
    () => getLatestPositions(vesselPositionsQuery.data ?? []),
    [vesselPositionsQuery.data],
  );
  const locatedPositions = useMemo(() => positions.filter(isLocatedVesselPosition), [positions]);
  const vesselsById = useMemo(
    () => new Map((vesselsQuery.data ?? []).map((vessel) => [vessel.id, vessel])),
    [vesselsQuery.data],
  );
  const selectedPosition = positions.find((position) => position.vessel === selectedVesselId);
  const selectedVessel = selectedPosition ? vesselsById.get(selectedPosition.vessel) : undefined;
  const locatedBerths = useMemo(() => berths.filter(isLocatedBerth), [berths]);
  const unlocatedBerths = useMemo(() => berths.filter((berth) => !isLocatedBerth(berth)), [berths]);
  const error = berthsQuery.isError ? parseApiError(berthsQuery.error) : null;

  const berthBounds = useMemo<LatLngBoundsExpression | null>(() => {
    if (locatedBerths.length === 0) return null;

    const latitudes = locatedBerths.map((berth) => berth.latitude);
    const longitudes = locatedBerths.map((berth) => berth.longitude);

    return [
      [Math.min(...latitudes), Math.min(...longitudes)],
      [Math.max(...latitudes), Math.max(...longitudes)],
    ];
  }, [locatedBerths]);

  const toggleLayer = (key: MapLayerKey) => {
    const nextLayers = new Set(enabledLayers);
    if (nextLayers.has(key)) {
      nextLayers.delete(key);
      if (key === 'vessels') setSelectedVesselId(null);
    } else {
      nextLayers.add(key);
    }

    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.set(
      'layers',
      mapLayers
        .filter((layer) => nextLayers.has(layer.key))
        .map((layer) => layer.key)
        .join(','),
    );
    setSearchParams(nextSearchParams, { replace: true });
  };

  return (
    <main className="map-page">
      <MapContainer
        className="map-page__canvas"
        center={KILINDINI_CENTER}
        zoom={14}
        minZoom={4}
        maxZoom={19}
        scrollWheelZoom
        zoomControl={false}
        attributionControl
      >
        <MapControls berthBounds={berthBounds} />
        {enabledLayers.has('basemap') && (
          <TileLayer url={tileConfiguration.url} attribution={tileConfiguration.attribution} />
        )}
        {enabledLayers.has('marine-flow') && <MarineFlowMapLayer />}
        {enabledLayers.has('marine-conditions') && <MarineConditionsMapLayer />}
        {enabledLayers.has('berths') &&
          locatedBerths.map((berth) => (
            <CircleMarker
              key={berth.id}
              center={[berth.latitude, berth.longitude]}
              radius={8}
              pathOptions={{
                color: '#06121b',
                fillColor: statusColors[berth.status],
                fillOpacity: 0.95,
                weight: 2,
              }}
            >
              <Popup>
                <div className="map-popup">
                  <strong className="map-popup__name">{berth.name}</strong>
                  <span className="map-popup__status">
                    {formatStatus(berth.status)}
                    {berth.is_occupied ? ' · Occupied' : ''}
                  </span>
                  {berth.assigned_vessel && (
                    <span>Assigned vessel: {berth.assigned_vessel.name}</span>
                  )}
                  <Link to={routes.berthDetails(berth.id)}>View berth details</Link>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        {vesselsLayerEnabled &&
          locatedPositions.map((position) => {
            const vessel = vesselsById.get(position.vessel);
            const vesselName = vessel?.name ?? `Unknown vessel · ${position.vessel.slice(0, 8)}`;
            const stale = isStalePosition(position, now);

            return (
              <Marker
                key={`${position.id}-${vessel?.name ?? 'unmatched'}`}
                position={[position.latitude, position.longitude]}
                icon={createVesselIcon(position, now)}
                title={`${vesselName}, ${formatPositionSpeed(position.speed_over_ground)}${stale ? ', stale position' : ''}`}
                eventHandlers={{ click: () => setSelectedVesselId(position.vessel) }}
              >
                <Tooltip className="map-vessel-tooltip" direction="top" offset={[0, -14]} permanent>
                  <span className={stale ? 'map-vessel-label--stale' : undefined}>
                    <strong>{vesselName}</strong>
                    <span>{formatPositionSpeed(position.speed_over_ground)}</span>
                  </span>
                </Tooltip>
              </Marker>
            );
          })}
      </MapContainer>

      {vesselsLayerEnabled && selectedPosition && (
        <VesselInspector
          position={selectedPosition}
          vessel={selectedVessel}
          now={now}
          onClose={() => setSelectedVesselId(null)}
        />
      )}

      <aside className="map-layers" aria-label="Map layers">
        <div className="map-layers__header">
          <h1 className="map-layers__title">Kilindini Harbour</h1>
          <span className="map-layers__count">{enabledLayers.size} ACTIVE</span>
        </div>

        <ul className="map-layers__list">
          {mapLayers.map((layer) => (
            <li key={layer.key}>
              <label className="map-layers__row">
                <span>{layer.label}</span>
                <input
                  type="checkbox"
                  className="map-layers__checkbox"
                  checked={enabledLayers.has(layer.key)}
                  onChange={() => toggleLayer(layer.key)}
                />
              </label>
            </li>
          ))}
        </ul>

        {berthsQuery.isPending || berthsQuery.isError ? (
          <div className="map-layers__message">
            <ServerErrors
              isPending={berthsQuery.isPending}
              isError={berthsQuery.isError}
              isFetching={berthsQuery.isFetching}
              parsedError={error}
              refetch={berthsQuery.refetch}
              requestedData="berths"
              noData={false}
            />
          </div>
        ) : berths.length === 0 ? (
          <p className="map-layers__message">No berths have been added yet.</p>
        ) : (
          <section className="map-unlocated" aria-labelledby="map-unlocated-title">
            <h2 id="map-unlocated-title" className="map-unlocated__title">
              Berths without coordinates
            </h2>
            {unlocatedBerths.length > 0 ? (
              <ul className="map-unlocated__list">
                {unlocatedBerths.map((berth) => (
                  <li key={berth.id}>
                    <Link to={routes.berthDetails(berth.id)}>{berth.name}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="map-unlocated__empty">All berths have coordinates.</p>
            )}
          </section>
        )}

        {vesselsLayerEnabled && (
          <section className="map-vessel-status" aria-label="Vessel map layer status">
            {vesselPositionsQuery.isPending || vesselPositionsQuery.isError ? (
              <ServerErrors
                isPending={vesselPositionsQuery.isPending}
                isError={vesselPositionsQuery.isError}
                isFetching={vesselPositionsQuery.isFetching}
                parsedError={
                  vesselPositionsQuery.isError ? parseApiError(vesselPositionsQuery.error) : null
                }
                refetch={vesselPositionsQuery.refetch}
                requestedData="vessel positions"
                noData={false}
              />
            ) : positions.length === 0 ? (
              <p role="status">No vessel positions have been recorded.</p>
            ) : locatedPositions.length === 0 ? (
              <p role="status">No valid coordinates are available for the latest positions.</p>
            ) : (
              <p role="status">
                {locatedPositions.length} vessel
                {locatedPositions.length === 1 ? '' : 's'} positioned · replayed or synthetic data
              </p>
            )}
            {vesselsQuery.isError && (
              <ServerErrors
                isPending={false}
                isError
                isFetching={vesselsQuery.isFetching}
                parsedError={parseApiError(vesselsQuery.error)}
                refetch={vesselsQuery.refetch}
                requestedData="vessel details"
                noData={false}
              />
            )}
          </section>
        )}
      </aside>

      {enabledLayers.has('berths') && (
        <aside className="map-legend" aria-label="Berth status legend">
          <h2 className="map-legend__title">Berth status</h2>
          <ul>
            <li>
              <span className="map-legend__marker map-legend__marker--active" />
              Active
            </li>
            <li>
              <span className="map-legend__marker map-legend__marker--maintenance" />
              Maintenance
            </li>
            <li>
              <span className="map-legend__marker map-legend__marker--inactive" />
              Inactive
            </li>
          </ul>
        </aside>
      )}

      {vesselsLayerEnabled && (
        <aside className="map-legend map-vessel-legend" aria-label="Vessel position legend">
          <h2 className="map-legend__title">Vessel positions</h2>
          <ul>
            <li>
              <span className="map-vessel-legend__marker" />
              Position within freshness window
            </li>
            <li>
              <span className="map-vessel-legend__marker map-vessel-legend__marker--stale" />
              Stale position
            </li>
          </ul>
          <ProvenanceBadge value="synthetic" />
        </aside>
      )}
    </main>
  );
}
