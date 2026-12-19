import { useEffect, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, Polyline, TileLayer } from 'react-leaflet';
import type { VesselPosition } from '../../../../api/models';
import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';
import { tileConfiguration } from '../../../../utils/mapConfig';
import './LastKnownPositionPanel.scss';

export interface VesselPositionData {
  latitude: number;
  longitude: number;
  speed: string | null;
  course: string | null;
  recordedAt: string;
  provenance?: unknown;
}

interface LastKnownPositionPanelProps {
  position?: VesselPositionData;
  positions: VesselPosition[];
  isLoading: boolean;
  hasError: boolean;
}

const formatMetric = (value: string | number | null | undefined, suffix: string) => {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? `${numericValue.toFixed(1)}${suffix}` : '—';
};

const isValidPosition = (item: VesselPosition) =>
  Number.isFinite(item.latitude) &&
  Number.isFinite(item.longitude) &&
  item.latitude >= -90 &&
  item.latitude <= 90 &&
  item.longitude >= -180 &&
  item.longitude <= 180;

const LastKnownPositionPanel = ({
  position,
  positions,
  isLoading,
  hasError,
}: LastKnownPositionPanelProps) => {
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);

  const track = positions
    .filter(isValidPosition)
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());

  // -1 means the replay initially displays the latest recorded position.
  const selectedIndex =
    currentIndex < 0 ? Math.max(track.length - 1, 0) : Math.min(currentIndex, track.length - 1);

  const selectedPosition = track[selectedIndex];

  const trackCoordinates: [number, number][] = track.map((item) => [item.latitude, item.longitude]);

  const selectedCoordinates: [number, number] | undefined = selectedPosition
    ? [selectedPosition.latitude, selectedPosition.longitude]
    : undefined;

  const latestPosition = track.at(-1);
  const latestCoordinates: [number, number] | undefined = latestPosition
    ? [latestPosition.latitude, latestPosition.longitude]
    : undefined;

  const formattedLastUpdate = position ? new Date(position.recordedAt).toLocaleString() : '—';

  const formattedSelectedTime = selectedPosition
    ? new Date(selectedPosition.recorded_at).toLocaleString()
    : '—';

  useEffect(() => {
    if (!isPlaying || track.length < 2 || selectedIndex >= track.length - 1) {
      return;
    }

    const timeout = window.setTimeout(() => {
      const nextIndex = selectedIndex + 1;

      setCurrentIndex(nextIndex);

      if (nextIndex >= track.length - 1) {
        setIsPlaying(false);
      }
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [isPlaying, selectedIndex, track.length]);

  const handlePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    if (selectedIndex >= track.length - 1) {
      setCurrentIndex(0);
    }

    setIsPlaying(true);
  };

  const handleReplayChange = (value: number) => {
    setIsPlaying(false);
    setCurrentIndex(value);
  };

  return (
    <article className="last-known-position">
      <div className="last-known-position__main">
        <div className="last-known-position__header">
          <h2>Last Known Position</h2>
          <ProvenanceBadge value={position?.provenance} />
        </div>

        <div className="last-known-position__chart">
          {isLoading ? (
            <div className="last-known-position__message">Loading vessel position history…</div>
          ) : hasError ? (
            <div className="last-known-position__message">
              Unable to load vessel position history.
            </div>
          ) : track.length === 0 ? (
            <div className="last-known-position__message">
              No recorded vessel positions are available.
            </div>
          ) : (
            <>
              <MapContainer
                className="last-known-position__map"
                center={selectedCoordinates ?? latestCoordinates!}
                zoom={12}
                scrollWheelZoom={false}
                attributionControl
              >
                <TileLayer
                  url={tileConfiguration.url}
                  attribution={tileConfiguration.attribution}
                />

                {trackCoordinates.length > 1 && (
                  <Polyline
                    positions={trackCoordinates}
                    pathOptions={{ color: '#00D2C8', weight: 3 }}
                  />
                )}

                {latestCoordinates && (
                  <CircleMarker
                    center={latestCoordinates}
                    radius={7}
                    pathOptions={{
                      color: '#FFFFFF',
                      weight: 2,
                      fillColor: '#168B75',
                      fillOpacity: 1,
                    }}
                  />
                )}

                {selectedCoordinates && (
                  <CircleMarker
                    center={selectedCoordinates}
                    radius={5}
                    pathOptions={{
                      color: '#FFFFFF',
                      weight: 2,
                      fillColor: '#00D2C8',
                      fillOpacity: 1,
                    }}
                  />
                )}
              </MapContainer>

              <span className="last-known-position__sector">
                RECORDED TRACK · {track.length} POSITIONS
              </span>
            </>
          )}
        </div>

        {!isLoading && !hasError && track.length > 1 && (
          <div className="last-known-position__replay">
            <div className="last-known-position__replay-header">
              <button
                type="button"
                className="last-known-position__play-button"
                onClick={handlePlayPause}
                aria-label={isPlaying ? 'Pause vessel track replay' : 'Play vessel track replay'}
              >
                {isPlaying ? 'PAUSE' : 'PLAY'}
              </button>

              <span className="last-known-position__replay-time">{formattedSelectedTime}</span>
            </div>

            <div className="last-known-position__replay-telemetry">
              <span>
                Speed: <strong>{formatMetric(selectedPosition?.speed_over_ground, ' kn')}</strong>
              </span>
              <span>
                Course: <strong>{formatMetric(selectedPosition?.course_over_ground, '°')}</strong>
              </span>
            </div>

            <input
              className="last-known-position__slider"
              type="range"
              min={0}
              max={track.length - 1}
              value={selectedIndex}
              onChange={(event) => handleReplayChange(Number(event.target.value))}
              aria-label="Vessel track replay position"
            />

            <div className="last-known-position__replay-footer">
              <span>OLDEST</span>
              <span>
                POSITION {selectedIndex + 1} / {track.length}
              </span>
              <span>LATEST</span>
            </div>
          </div>
        )}

        {!isLoading && !hasError && track.length === 1 && (
          <p className="last-known-position__replay-message">
            Only one recorded position is available. Track replay requires at least two.
          </p>
        )}
      </div>

      <div className="last-known-position__metadata">
        <div className="last-known-position__coordinates">
          <span>Coordinates</span>

          <div className="last-known-position__coordinate-value">
            <strong>{position ? `${position.latitude}, ${position.longitude}` : '—'}</strong>
          </div>
        </div>

        <div className="last-known-position__metrics">
          <div>
            <span>Speed</span>
            <strong>{formatMetric(position?.speed, ' kn')}</strong>
          </div>

          <div>
            <span>Course</span>
            <strong>{formatMetric(position?.course, '°')}</strong>
          </div>
        </div>

        <div className="last-known-position__update">
          <span>Last Update</span>
          <strong>{formattedLastUpdate}</strong>
        </div>
      </div>
    </article>
  );
};

export default LastKnownPositionPanel;
