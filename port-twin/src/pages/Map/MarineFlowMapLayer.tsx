import { useMemo, useState } from 'react';
import { ImageOverlay } from 'react-leaflet';
import type { LatLngBoundsExpression } from 'leaflet';

import type { MarinePrediction } from '../../api/models';
import { useGetMarinePredictions } from '../../hooks/predictions/useGetMarinePredictions';
import { useGetMarinePredictionDetails } from '../../hooks/predictions/useGetMarinePredictionDetails';
import { guardMarineGrid, guardMarinePredictionResult } from '../../utils/apiDataGuards';
import {
  drawMarineFlowFrame,
  getMarineFlowFrame,
  getMarineFlowFrameStats,
} from '../../utils/marineFlowRenderer';

const isCompleted = (prediction: MarinePrediction) => prediction.status === 'completed';

const getLatestCompletedPrediction = (predictions: MarinePrediction[]) =>
  [...predictions]
    .filter(isCompleted)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];

const formatPredictionTime = (value: string) => {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return 'Time unavailable';

  return (
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(timestamp) + ' UTC'
  );
};

const formatStepTime = (startTime: string, step: number, stepSeconds: number) => {
  const timestamp = Date.parse(startTime) + step * stepSeconds * 1000;
  if (!Number.isFinite(timestamp)) return `Step ${step + 1}`;

  return (
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(timestamp) + ' UTC'
  );
};

const createFlowImage = (
  frame: ReturnType<typeof getMarineFlowFrame>,
  width: number,
  height: number,
) => {
  const source = document.createElement('canvas');
  source.width = width;
  source.height = height;

  drawMarineFlowFrame(source, frame);

  // Backend latitude rows ascend south-to-north.
  // Flip vertically because the top of a Leaflet image is its northern edge.
  const flipped = document.createElement('canvas');
  flipped.width = width;
  flipped.height = height;

  const context = flipped.getContext('2d');
  if (!context) return null;

  context.translate(0, height);
  context.scale(1, -1);
  context.drawImage(source, 0, 0);

  return flipped.toDataURL('image/png');
};

const getValidGrid = (prediction: MarinePrediction) => {
  const guarded = guardMarineGrid(prediction.grid);
  if (!guarded.recognised) return null;

  const grid = guarded.value;
  const validBounds =
    Number.isFinite(grid.west) &&
    Number.isFinite(grid.east) &&
    Number.isFinite(grid.south) &&
    Number.isFinite(grid.north) &&
    grid.west < grid.east &&
    grid.south < grid.north &&
    grid.west >= -180 &&
    grid.east <= 180 &&
    grid.south >= -90 &&
    grid.north <= 90;

  const validDimensions =
    Number.isInteger(grid.nx) && Number.isInteger(grid.ny) && grid.nx >= 2 && grid.ny >= 2;

  const supportedCrs = !grid.crs || grid.crs === 'EPSG:4326';

  if (!validBounds || !validDimensions || !supportedCrs) return null;

  return grid;
};

export default function MarineFlowMapLayer() {
  const predictionsQuery = useGetMarinePredictions(1, true);
  const predictions = useMemo(
    () => predictionsQuery.data?.results ?? [],
    [predictionsQuery.data?.results],
  );

  const latestPrediction = useMemo(() => getLatestCompletedPrediction(predictions), [predictions]);

  const [selectedPredictionId, setSelectedPredictionId] = useState('');
  const [stepSelection, setStepSelection] = useState<{
    predictionId: string;
    step: number;
  } | null>(null);

  const selectedPrediction = predictions.find(
    (prediction) => prediction.id === selectedPredictionId && isCompleted(prediction),
  );

  const activePrediction = selectedPrediction ?? latestPrediction;

  const predictionQuery = useGetMarinePredictionDetails(activePrediction?.id);
  const prediction = predictionQuery.data;

  const step = stepSelection?.predictionId === activePrediction?.id ? stepSelection.step : 0;

  const grid = useMemo(() => (prediction ? getValidGrid(prediction) : null), [prediction]);

  const guardedResult = useMemo(
    () => guardMarinePredictionResult(prediction?.result_data),
    [prediction?.result_data],
  );

  const guardedForecast = useMemo(() => {
    const forecast = prediction?.forecast;
    if (!forecast || typeof forecast !== 'object') return null;

    const value = forecast as {
      start_time?: unknown;
      steps?: unknown;
      step_seconds?: unknown;
    };

    if (
      typeof value.start_time !== 'string' ||
      typeof value.step_seconds !== 'number' ||
      !Number.isFinite(value.step_seconds) ||
      value.step_seconds <= 0
    ) {
      return null;
    }

    return {
      startTime: value.start_time,
      stepSeconds: value.step_seconds,
      steps: typeof value.steps === 'number' ? value.steps : undefined,
    };
  }, [prediction?.forecast]);

  const result = guardedResult.recognised ? guardedResult.value : null;
  const frameCount = result?.water_level_m.length ?? 0;

  const dimensionsMatch =
    Boolean(grid && result) &&
    grid!.ny === result!.water_level_m[0]?.length &&
    grid!.nx === result!.water_level_m[0]?.[0]?.length;

  const validPrediction = Boolean(
    prediction &&
    prediction.status === 'completed' &&
    grid &&
    result &&
    guardedForecast &&
    dimensionsMatch &&
    frameCount > 0,
  );

  const activeStep = Math.min(step, Math.max(frameCount - 1, 0));

  const frame = useMemo(() => {
    if (!validPrediction || !result) return null;
    return getMarineFlowFrame(result, activeStep);
  }, [validPrediction, result, activeStep]);

  const stats = useMemo(() => (frame ? getMarineFlowFrameStats(frame) : null), [frame]);

  const imageUrl = useMemo(() => {
    if (!frame || !grid) return null;
    return createFlowImage(frame, grid.nx, grid.ny);
  }, [frame, grid]);

  const bounds = useMemo<LatLngBoundsExpression | null>(() => {
    if (!grid) return null;
    return [
      [grid.south, grid.west],
      [grid.north, grid.east],
    ];
  }, [grid]);

  const noCompletedPredictions =
    !predictionsQuery.isPending && !predictionsQuery.isError && !latestPrediction;

  return (
    <>
      {validPrediction && imageUrl && bounds && (
        <ImageOverlay url={imageUrl} bounds={bounds} opacity={0.82} interactive={false} />
      )}

      <aside className="map-marine-flow" aria-label="Marine flow prediction controls">
        <header className="map-marine-flow__header">
          <h2>Marine flow</h2>
          <span>AI ESTIMATE</span>
        </header>

        {predictionsQuery.isPending ? (
          <p role="status">Loading predictions…</p>
        ) : predictionsQuery.isError ? (
          <p role="alert">Unable to load marine predictions.</p>
        ) : noCompletedPredictions ? (
          <p role="status">No completed marine predictions are available.</p>
        ) : (
          <>
            <label className="map-marine-flow__field">
              <span>Prediction</span>
              <select
                value={activePrediction?.id ?? ''}
                onChange={(event) => {
                  setSelectedPredictionId(event.target.value);
                  setStepSelection(null);
                }}
              >
                {predictions
                  .filter(isCompleted)
                  .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatPredictionTime(item.created_at)}
                    </option>
                  ))}
              </select>
            </label>

            {predictionQuery.isPending ? (
              <p role="status">Loading prediction output…</p>
            ) : predictionQuery.isError ? (
              <p role="alert">Unable to load this prediction's output.</p>
            ) : !validPrediction ? (
              <p role="status">Prediction output is unavailable or its grid metadata is invalid.</p>
            ) : (
              <>
                <div className="map-marine-flow__step">
                  <label htmlFor="map-marine-flow-step">Forecast step</label>
                  <span>
                    {guardedForecast
                      ? formatStepTime(
                          guardedForecast.startTime,
                          activeStep,
                          guardedForecast.stepSeconds,
                        )
                      : `Step ${activeStep + 1}`}
                  </span>
                </div>

                <input
                  id="map-marine-flow-step"
                  className="map-marine-flow__range"
                  type="range"
                  min={0}
                  max={Math.max(frameCount - 1, 0)}
                  step={1}
                  value={activeStep}
                  onChange={(event) =>
                    setStepSelection({
                      predictionId: activePrediction!.id,
                      step: Number(event.target.value),
                    })
                  }
                />

                {stats && (
                  <div className="map-marine-flow__legend">
                    <span>Water level</span>
                    <div className="map-marine-flow__gradient" />
                    <div className="map-marine-flow__legend-values">
                      <span>{stats.minWaterLevel.toFixed(2)} m</span>
                      <span>{stats.maxWaterLevel.toFixed(2)} m</span>
                    </div>
                    <p>Maximum current speed: {stats.maxCurrentSpeed.toFixed(2)} m/s</p>
                  </div>
                )}
              </>
            )}
          </>
        )}

        <p className="map-marine-flow__disclaimer">
          Model estimates are limited to the prediction grid and are for decision support only. Not
          for navigation or vessel-safety decisions.
        </p>
      </aside>
    </>
  );
}
