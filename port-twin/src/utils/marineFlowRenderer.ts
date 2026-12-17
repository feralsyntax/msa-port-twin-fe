import type { MarinePredictionResultData } from './apiDataGuards';

export interface MarineFlowFrameStats {
  minWaterLevel: number;
  maxWaterLevel: number;
  maxCurrentSpeed: number;
}

export interface MarineFlowFrame {
  waterLevel: number[][];
  currentU: number[][];
  currentV: number[][];
}

export const getMarineFlowFrame = (
  result: MarinePredictionResultData,
  step: number,
): MarineFlowFrame => ({
  waterLevel: result.water_level_m[step],
  currentU: result.current_u_ms[step],
  currentV: result.current_v_ms[step],
});

export const getMarineFlowFrameStats = ({
  waterLevel,
  currentU,
  currentV,
}: MarineFlowFrame): MarineFlowFrameStats => {
  let minWaterLevel = Number.POSITIVE_INFINITY;
  let maxWaterLevel = Number.NEGATIVE_INFINITY;
  let maxCurrentSpeed = 0;

  waterLevel.forEach((row, y) => {
    row.forEach((level, x) => {
      minWaterLevel = Math.min(minWaterLevel, level);
      maxWaterLevel = Math.max(maxWaterLevel, level);
      maxCurrentSpeed = Math.max(maxCurrentSpeed, Math.hypot(currentU[y][x], currentV[y][x]));
    });
  });

  return { minWaterLevel, maxWaterLevel, maxCurrentSpeed };
};

export const drawMarineFlowFrame = (
  canvas: HTMLCanvasElement,
  frame: MarineFlowFrame,
  stats: MarineFlowFrameStats = getMarineFlowFrameStats(frame),
): void => {
  const context = canvas.getContext('2d');
  if (!context) return;

  const rows = frame.waterLevel.length;
  const columns = frame.waterLevel[0].length;

  canvas.width = columns;
  canvas.height = rows;
  context.imageSmoothingEnabled = false;

  frame.waterLevel.forEach((row, y) => {
    row.forEach((level, x) => {
      const range = stats.maxWaterLevel - stats.minWaterLevel;
      const normalised = range === 0 ? 0.5 : (level - stats.minWaterLevel) / range;
      const hue = 215 - normalised * 210;

      context.fillStyle = `hsl(${hue} 78% 46%)`;
      context.fillRect(x, y, 1, 1);
    });
  });

  if (stats.maxCurrentSpeed === 0) return;

  const stride = Math.max(1, Math.ceil(Math.max(columns, rows) / 18));
  const arrowLength = stride * 0.8;
  const arrowHead = Math.max(0.18, stride * 0.16);

  context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  context.fillStyle = 'rgba(255, 255, 255, 0.92)';
  context.lineWidth = Math.max(0.08, stride * 0.035);

  for (let y = Math.floor(stride / 2); y < rows; y += stride) {
    for (let x = Math.floor(stride / 2); x < columns; x += stride) {
      const u = frame.currentU[y][x];
      const v = frame.currentV[y][x];
      const speed = Math.hypot(u, v);

      if (speed === 0) continue;

      const length = (speed / stats.maxCurrentSpeed) * arrowLength;
      const startX = x + 0.5;
      const startY = y + 0.5;
      const endX = startX + (u / speed) * length;
      const endY = startY - (v / speed) * length;
      const angle = Math.atan2(endY - startY, endX - startX);

      context.beginPath();
      context.moveTo(startX, startY);
      context.lineTo(endX, endY);
      context.stroke();

      context.beginPath();
      context.moveTo(endX, endY);
      context.lineTo(
        endX - arrowHead * Math.cos(angle - Math.PI / 6),
        endY - arrowHead * Math.sin(angle - Math.PI / 6),
      );
      context.lineTo(
        endX - arrowHead * Math.cos(angle + Math.PI / 6),
        endY - arrowHead * Math.sin(angle + Math.PI / 6),
      );
      context.closePath();
      context.fill();
    }
  }
};
