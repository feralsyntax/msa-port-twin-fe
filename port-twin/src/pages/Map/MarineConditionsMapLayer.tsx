import { useState } from 'react';
import { CircleMarker, Popup } from 'react-leaflet';

import type { MarineConditionsListSource } from '../../api/models';
import { useGetMarineConditions } from '../../hooks/marine-conditions/useGetMarineConditions';

const sourceOptions: { value: MarineConditionsListSource | 'all'; label: string }[] = [
  { value: 'all', label: 'All sources' },
  { value: 'observed', label: 'Observed' },
  { value: 'external', label: 'External' },
  { value: 'demo', label: 'Demo' },
  { value: 'ai_prediction', label: 'AI prediction' },
];

const sourceColors: Record<string, string> = {
  observed: '#00d2c8',
  external: '#5b9bff',
  demo: '#f5a623',
  ai_prediction: '#bd8cff',
};

const parseMeasurement = (value: string | null) => {
  if (value === null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export default function MarineConditionsMapLayer() {
  const [source, setSource] = useState<MarineConditionsListSource | 'all'>('all');

  const query = useGetMarineConditions(1, source === 'all' ? undefined : source, true);

  const conditions = (query.data?.results ?? []).filter(
    (condition) =>
      Number.isFinite(condition.latitude) &&
      condition.latitude >= -90 &&
      condition.latitude <= 90 &&
      Number.isFinite(condition.longitude) &&
      condition.longitude >= -180 &&
      condition.longitude <= 180,
  );

  return (
    <>
      {conditions.map((condition) => (
        <CircleMarker
          key={condition.id}
          center={[condition.latitude, condition.longitude]}
          radius={6}
          pathOptions={{
            color: '#06121b',
            fillColor: sourceColors[condition.source] ?? '#ffffff',
            fillOpacity: 0.9,
            weight: 1.5,
          }}
        >
          <Popup>
            <div className="map-popup">
              <strong className="map-popup__name">Marine condition</strong>
              <span>Source: {condition.source.replace(/_/g, ' ')}</span>
              <span>Recorded: {new Date(condition.recorded_at).toLocaleString()}</span>
              <span>
                Water level: {parseMeasurement(condition.water_level)?.toFixed(2) ?? '—'} m
              </span>
              <span>
                Current speed: {parseMeasurement(condition.current_speed)?.toFixed(2) ?? '—'} m/s
              </span>
              <span>
                Current direction:{' '}
                {parseMeasurement(condition.current_direction)?.toFixed(1) ?? '—'}°
              </span>
              <span>
                Wind speed: {parseMeasurement(condition.wind_speed)?.toFixed(1) ?? '—'} m/s
              </span>
            </div>
          </Popup>
        </CircleMarker>
      ))}

      <aside className="map-marine-conditions" aria-label="Marine conditions filter">
        <label htmlFor="map-marine-conditions-source">Condition source</label>
        <select
          id="map-marine-conditions-source"
          value={source}
          onChange={(event) => setSource(event.target.value as MarineConditionsListSource | 'all')}
        >
          {sourceOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {query.isPending ? (
          <p role="status">Loading conditions…</p>
        ) : query.isError ? (
          <p role="alert">Unable to load marine conditions.</p>
        ) : (
          <p role="status">
            {conditions.length} condition marker{conditions.length === 1 ? '' : 's'}
          </p>
        )}
      </aside>
    </>
  );
}
