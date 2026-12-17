import { useEffect, useMemo, useRef } from 'react';
import type { MarinePredictionResultData } from '../../../../utils/apiDataGuards';
import {
  drawMarineFlowFrame,
  getMarineFlowFrame,
  getMarineFlowFrameStats,
} from '../../../../utils/marineFlowRenderer';
import './PredictedWaterFlow.scss';
import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';

interface PredictedWaterFlowProps {
  result: MarinePredictionResultData;
  currentStep: number;
  totalSteps: number;
  startTime: string | undefined;
  stepIntervalHours: number | undefined;
  isPlaying: boolean;
  onStepChange: (step: number) => void;
  onPlayPause: () => void;
  compact?: boolean;
}

const formatHours = (hours: number) => Number(hours.toFixed(2));

const PredictedWaterFlow = ({
  result,
  currentStep,
  totalSteps,
  startTime,
  stepIntervalHours,
  isPlaying,
  onStepChange,
  onPlayPause,
  compact = false,
}: PredictedWaterFlowProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const frame = useMemo(() => getMarineFlowFrame(result, currentStep), [result, currentStep]);

  const frameStats = useMemo(() => getMarineFlowFrameStats(frame), [frame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    drawMarineFlowFrame(canvas, frame, frameStats);
  }, [frame, frameStats]);

  const waterLevelFrame = frame.waterLevel;
  const progress = (currentStep / Math.max(totalSteps - 1, 1)) * 100;

  const stepOffsetHours =
    stepIntervalHours === undefined ? undefined : (currentStep + 1) * stepIntervalHours;

  const stepTime =
    startTime && stepOffsetHours !== undefined
      ? new Date(Date.parse(startTime) + stepOffsetHours * 60 * 60 * 1000)
      : null;

  const timeLabel =
    stepOffsetHours === undefined
      ? 'Time offset unavailable'
      : stepTime && Number.isFinite(stepTime.getTime())
        ? `T+${formatHours(stepOffsetHours)} h · ${stepTime.toISOString().slice(0, 16).replace('T', ' ')} UTC`
        : `T+${formatHours(stepOffsetHours)} h`;

  const labelCount = Math.min(totalSteps - 1, 5);
  const labelSteps = Array.from({ length: labelCount + 1 }, (_, index) =>
    labelCount === 0 ? 0 : Math.round((index * (totalSteps - 1)) / labelCount),
  );
  const tickStride = Math.max(1, Math.ceil(totalSteps / 6));

  return (
    <section className={`predicted-water-flow${compact ? ' predicted-water-flow--compact' : ''}`}>
      <div className="predicted-water-flow__header">
        <div className="predicted-water-flow__title">
          <span className="material-symbols-outlined" aria-hidden="true">
            waves
          </span>
          <h2>Predicted Water Flow</h2>
          <ProvenanceBadge value="ai_prediction" context="prediction" />
        </div>
      </div>

      <div
        className="predicted-water-flow__canvas"
        style={{ aspectRatio: `${waterLevelFrame[0].length} / ${waterLevelFrame.length}` }}
      >
        <canvas
          ref={canvasRef}
          className="predicted-water-flow__grid"
          width={waterLevelFrame[0].length}
          height={waterLevelFrame.length}
          role="img"
          aria-label={`AI-estimated water level in metres and current direction, forecast step ${currentStep + 1} of ${totalSteps}`}
        >
          Water-level grid with current vectors for this forecast step.
        </canvas>

        <div className="predicted-water-flow__legend">
          <div className="predicted-water-flow__legend-heading">
            <span>WATER LEVEL</span>
            <span>
              {frameStats.minWaterLevel.toFixed(2)} – {frameStats.maxWaterLevel.toFixed(2)} m
            </span>
          </div>
          <div className="predicted-water-flow__color-scale" />
          <div className="predicted-water-flow__legend-heading">
            <span>CURRENT SPEED · ARROW LENGTH</span>
            <span>0 – {frameStats.maxCurrentSpeed.toFixed(2)} m/s</span>
          </div>
        </div>
      </div>

      <div className="predicted-water-flow__timeline">
        <div className="predicted-water-flow__timeline-heading">
          <div>
            <span>
              Forecast Step {currentStep + 1} / {totalSteps}
            </span>
            <span className="predicted-water-flow__time-offset">{timeLabel}</span>
          </div>

          <button
            type="button"
            onClick={onPlayPause}
            disabled={totalSteps < 2}
            aria-label={isPlaying ? 'Pause forecast timeline' : 'Play forecast timeline'}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {isPlaying ? 'pause' : 'play_arrow'}
            </span>
            {isPlaying ? 'PAUSE' : 'PLAY'}
          </button>
        </div>

        <div className="predicted-water-flow__scrubber">
          <button
            type="button"
            aria-label="Previous forecast step"
            disabled={currentStep === 0}
            onClick={() => onStepChange(currentStep - 1)}
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(totalSteps - 1, 0)}
            value={currentStep}
            aria-label="Forecast timeline step"
            style={{ '--progress': `${progress}%` } as React.CSSProperties}
            onChange={(event) => onStepChange(Number(event.target.value))}
          />

          <button
            type="button"
            aria-label="Next forecast step"
            disabled={currentStep === totalSteps - 1}
            onClick={() => onStepChange(currentStep + 1)}
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>

        <div className="predicted-water-flow__timeline-labels">
          {labelSteps.map((step) => (
            <span key={step} className={currentStep === step ? 'is-active' : ''}>
              {stepIntervalHours === undefined
                ? `Step ${step + 1}`
                : `T+${formatHours((step + 1) * stepIntervalHours)}h`}
            </span>
          ))}
        </div>

        <div className="predicted-water-flow__ticks">
          {Array.from({ length: totalSteps }, (_, index) => (
            <span key={index} className={index % tickStride === 0 ? 'is-major' : ''} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default PredictedWaterFlow;
