import type {
  MarinePrediction as ApiMarinePrediction,
  SimulationRunStatusEnum,
} from '../../../../api/models';

export type MarinePrediction = ApiMarinePrediction;

export type PredictionStatus = SimulationRunStatusEnum;

export type PredictionFilter = 'all' | PredictionStatus;
