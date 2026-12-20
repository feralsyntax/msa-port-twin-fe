import type { MarineForecastInput, ScenarioParameters } from '../api/models';

export type UnrecognisedData =
  | { recognised: false; reason: 'unrecognised-format' }
  | { recognised: false; reason: 'missing-value' };

export type GuardedData<T> = { recognised: true; value: T } | UnrecognisedData;

export interface MarinePredictionResultData {
  water_level_m: number[][][];
  current_u_ms: number[][][];
  current_v_ms: number[][][];
}

export interface MarineGridInput {
  west: number;
  south: number;
  east: number;
  north: number;
  nx: number;
  ny: number;
  crs?: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isNumericTensor3d = (value: unknown): value is number[][][] => {
  if (!Array.isArray(value) || value.length === 0) return false;

  const firstFrame = value[0];
  if (!Array.isArray(firstFrame) || firstFrame.length === 0) return false;

  const firstRow = firstFrame[0];
  if (!Array.isArray(firstRow) || firstRow.length === 0) return false;

  const rowCount = firstFrame.length;
  const columnCount = firstRow.length;

  return value.every(
    (frame) =>
      Array.isArray(frame) &&
      frame.length === rowCount &&
      frame.every(
        (row) => Array.isArray(row) && row.length === columnCount && row.every(isFiniteNumber),
      ),
  );
};

const getTensorShape = (tensor: number[][][]) => ({
  steps: tensor.length,
  rows: tensor[0].length,
  columns: tensor[0][0].length,
});

export const guardMarinePredictionResult = (
  value: unknown,
): GuardedData<MarinePredictionResultData> => {
  if (!isObject(value)) {
    return {
      recognised: false,
      reason: value === null || value === undefined ? 'missing-value' : 'unrecognised-format',
    };
  }

  const { water_level_m, current_u_ms, current_v_ms } = value;
  if (
    !isNumericTensor3d(water_level_m) ||
    !isNumericTensor3d(current_u_ms) ||
    !isNumericTensor3d(current_v_ms)
  ) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  const waterShape = getTensorShape(water_level_m);
  const uShape = getTensorShape(current_u_ms);
  const vShape = getTensorShape(current_v_ms);
  if (
    waterShape.steps !== uShape.steps ||
    waterShape.steps !== vShape.steps ||
    waterShape.rows !== uShape.rows ||
    waterShape.rows !== vShape.rows ||
    waterShape.columns !== uShape.columns ||
    waterShape.columns !== vShape.columns
  ) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  return {
    recognised: true,
    value: { water_level_m, current_u_ms, current_v_ms },
  };
};

export const guardMarineGrid = (value: unknown): GuardedData<MarineGridInput> => {
  if (!isObject(value)) return { recognised: false, reason: 'missing-value' };

  if (
    isFiniteNumber(value.west) &&
    isFiniteNumber(value.south) &&
    isFiniteNumber(value.east) &&
    isFiniteNumber(value.north) &&
    isFiniteNumber(value.nx) &&
    isFiniteNumber(value.ny)
  ) {
    return {
      recognised: true,
      value: {
        west: value.west,
        south: value.south,
        east: value.east,
        north: value.north,
        nx: value.nx,
        ny: value.ny,
        ...(typeof value.crs === 'string' ? { crs: value.crs } : {}),
      },
    };
  }

  return { recognised: false, reason: 'unrecognised-format' };
};

export const guardMarineForecast = (value: unknown): GuardedData<MarineForecastInput> => {
  if (!isObject(value)) return { recognised: false, reason: 'missing-value' };
  if (typeof value.start_time !== 'string') {
    return { recognised: false, reason: 'unrecognised-format' };
  }
  return { recognised: true, value: { start_time: value.start_time } };
};

export const guardScenarioParameters = (value: unknown): GuardedData<ScenarioParameters> => {
  if (!isObject(value)) return { recognised: false, reason: 'missing-value' };

  if (
    !isFiniteNumber(value.average_service_time_hours) ||
    !isFiniteNumber(value.simulation_hours) ||
    (value.expected_vessel_arrivals !== undefined &&
      !isFiniteNumber(value.expected_vessel_arrivals)) ||
    (value.arrival_interval_hours !== undefined && !isFiniteNumber(value.arrival_interval_hours)) ||
    (value.available_berths !== undefined && !isFiniteNumber(value.available_berths))
  ) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  return {
    recognised: true,
    value: {
      simulation_hours: value.simulation_hours,
      average_service_time_hours: value.average_service_time_hours,
      ...(value.expected_vessel_arrivals === undefined
        ? {}
        : { expected_vessel_arrivals: value.expected_vessel_arrivals }),
      ...(value.arrival_interval_hours === undefined
        ? {}
        : { arrival_interval_hours: value.arrival_interval_hours }),
      ...(value.available_berths === undefined ? {} : { available_berths: value.available_berths }),
    },
  };
};

export const guardObjectArray = (value: unknown): GuardedData<Record<string, unknown>[]> => {
  if (!Array.isArray(value)) return { recognised: false, reason: 'unrecognised-format' };
  if (!value.every(isObject)) return { recognised: false, reason: 'unrecognised-format' };
  return { recognised: true, value };
};

export const guardRecord = (value: unknown): GuardedData<Record<string, unknown>> => {
  if (!isObject(value)) return { recognised: false, reason: 'unrecognised-format' };
  return { recognised: true, value };
};

export interface PilotingSpeedPeriod {
  start_hour: number;
  end_hour: number;
  speed_knots: number;
}

export interface PilotingSpeedSchedule {
  unit: string;
  label?: string;
  scope?: string;
  description?: string;
  periods: PilotingSpeedPeriod[];
}

export interface CraneAssignment {
  berth_id: string;
  crane_id: number;
  vessel_id: string;
  start_hour: number;
  end_hour: number;
}

export interface CraneSchedule {
  unit: string;
  assignments: CraneAssignment[];
}

export interface MarineConditionSample {
  step: number;
  start_time: string;
  end_time: string;
  mean_water_level_m: number;
  minimum_water_level_m: number;
  maximum_water_level_m: number;
  mean_current_speed_ms: number;
  maximum_current_speed_ms: number;
}

export interface MarineConditions {
  prediction_id?: string;
  model_version?: string;
  contract_version?: string;
  scope?: string;
  description?: string;
  hourly_conditions: MarineConditionSample[];
}

export const guardPilotingSpeedSchedule = (value: unknown): GuardedData<PilotingSpeedSchedule> => {
  if (!isObject(value) || !Array.isArray(value.periods)) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  const periods = value.periods;

  if (
    !periods.every(
      (period) =>
        isObject(period) &&
        isFiniteNumber(period.start_hour) &&
        isFiniteNumber(period.end_hour) &&
        period.end_hour > period.start_hour &&
        isFiniteNumber(period.speed_knots) &&
        period.speed_knots > 0,
    )
  ) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  return {
    recognised: true,
    value: {
      unit: typeof value.unit === 'string' ? value.unit : 'knots',
      ...(typeof value.label === 'string' ? { label: value.label } : {}),
      ...(typeof value.scope === 'string' ? { scope: value.scope } : {}),
      ...(typeof value.description === 'string' ? { description: value.description } : {}),
      periods: periods.map((period) => ({
        start_hour: (period as Record<string, number>).start_hour,
        end_hour: (period as Record<string, number>).end_hour,
        speed_knots: (period as Record<string, number>).speed_knots,
      })),
    },
  };
};

export const guardCraneSchedule = (value: unknown): GuardedData<CraneSchedule> => {
  if (!isObject(value) || !Array.isArray(value.assignments)) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  if (
    !value.assignments.every(
      (assignment) =>
        isObject(assignment) &&
        typeof assignment.berth_id === 'string' &&
        typeof assignment.vessel_id === 'string' &&
        isFiniteNumber(assignment.crane_id) &&
        isFiniteNumber(assignment.start_hour) &&
        isFiniteNumber(assignment.end_hour) &&
        assignment.end_hour > assignment.start_hour,
    )
  ) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  return {
    recognised: true,
    value: {
      unit: typeof value.unit === 'string' ? value.unit : 'simulation_hours',
      assignments: value.assignments.map((item) => ({
        berth_id: (item as Record<string, unknown>).berth_id as string,
        vessel_id: (item as Record<string, unknown>).vessel_id as string,
        crane_id: (item as Record<string, unknown>).crane_id as number,
        start_hour: (item as Record<string, unknown>).start_hour as number,
        end_hour: (item as Record<string, unknown>).end_hour as number,
      })),
    },
  };
};

export const guardMarineConditions = (value: unknown): GuardedData<MarineConditions> => {
  if (!isObject(value) || !Array.isArray(value.hourly_conditions)) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  const validSamples = value.hourly_conditions.every(
    (sample) =>
      isObject(sample) &&
      isFiniteNumber(sample.step) &&
      typeof sample.start_time === 'string' &&
      typeof sample.end_time === 'string' &&
      isFiniteNumber(sample.mean_water_level_m) &&
      isFiniteNumber(sample.minimum_water_level_m) &&
      isFiniteNumber(sample.maximum_water_level_m) &&
      isFiniteNumber(sample.mean_current_speed_ms) &&
      isFiniteNumber(sample.maximum_current_speed_ms),
  );

  if (!validSamples) {
    return { recognised: false, reason: 'unrecognised-format' };
  }

  return {
    recognised: true,
    value: {
      ...(typeof value.prediction_id === 'string' ? { prediction_id: value.prediction_id } : {}),
      ...(typeof value.model_version === 'string' ? { model_version: value.model_version } : {}),
      ...(typeof value.contract_version === 'string'
        ? { contract_version: value.contract_version }
        : {}),
      ...(typeof value.scope === 'string' ? { scope: value.scope } : {}),
      ...(typeof value.description === 'string' ? { description: value.description } : {}),
      hourly_conditions: value.hourly_conditions as MarineConditionSample[],
    },
  };
};
