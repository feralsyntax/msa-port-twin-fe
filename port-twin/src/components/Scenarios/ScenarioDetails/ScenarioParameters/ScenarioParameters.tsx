import { Link } from 'react-router-dom';

import type { ArrivalSourceEnum, NominalPilotingSpeedPeriod } from '../../../../api/models';
import { useGetMarinePredictionDetails } from '../../../../hooks/predictions/useGetMarinePredictionDetails';
import { parseApiError } from '../../../../utils/apiError';
import { routes } from '../../../../utils/routes';

import './ScenarioParameters.scss';

interface ScenarioParametersProps {
  arrivalInterval?: number;
  averageServiceTime: number;
  simulationHours: number;
  expectedArrivals?: number;
  availableBerths?: number | null;
  marinePredictionId?: string;
  arrivalSource?: ArrivalSourceEnum;
  randomSeed?: number;
  pilotingSpeedSchedule?: NominalPilotingSpeedPeriod[];
  createdAt: string;
  updatedAt: string;
}

const formatDate = (value: string): string => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  }).format(date);
};

const formatNumber = (value: number): string =>
  Number.isInteger(value) ? String(value) : value.toFixed(2);

const getArrivalSourceLabel = (source?: ArrivalSourceEnum): string => {
  switch (source) {
    case 'fixed':
      return 'Fixed';
    case 'ais':
      return 'AIS';
    case 'stochastic':
      return 'Stochastic';
    default:
      return 'Not specified';
  }
};

const ScenarioParameters = ({
  arrivalInterval,
  averageServiceTime,
  simulationHours,
  expectedArrivals,
  availableBerths,
  marinePredictionId,
  arrivalSource,
  randomSeed,
  pilotingSpeedSchedule,
  createdAt,
  updatedAt,
}: ScenarioParametersProps) => {
  const predictionQuery = useGetMarinePredictionDetails(marinePredictionId);

  const predictionError = predictionQuery.isError ? parseApiError(predictionQuery.error) : null;

  const parameters = [
    {
      label: 'Arrival Interval',
      value: arrivalInterval == null ? 'Not specified' : `${arrivalInterval} hrs (mean spacing)`,
    },
    {
      label: 'Average Service Time',
      value: `${averageServiceTime.toFixed(1)} hrs per vessel`,
    },
    {
      label: 'Simulation Hours',
      value: `${simulationHours.toFixed(1)} hrs`,
    },
    {
      label: 'Expected Arrivals',
      value: expectedArrivals == null ? 'Not specified' : `${expectedArrivals} vessels`,
    },
    {
      label: 'Available Berths',
      value:
        availableBerths == null
          ? 'Not specified'
          : `${availableBerths} ${availableBerths === 1 ? 'berth' : 'berths'}`,
    },
    {
      label: 'Arrival Source',
      value: getArrivalSourceLabel(arrivalSource),
    },
    ...(arrivalSource === 'stochastic'
      ? [
          {
            label: 'Random Seed',
            value: randomSeed == null ? 'Not specified' : String(randomSeed),
          },
        ]
      : []),
  ];

  const predictionContent = !marinePredictionId ? (
    'None'
  ) : predictionQuery.isPending ? (
    'Loading prediction...'
  ) : predictionQuery.data ? (
    <Link to={routes.predictionDetails(marinePredictionId)}>
      {predictionQuery.data.model_version} · {formatDate(predictionQuery.data.created_at)}
    </Link>
  ) : predictionError?.status === 404 ? (
    `Linked prediction no longer exists (${marinePredictionId})`
  ) : (
    <Link to={routes.predictionDetails(marinePredictionId)}>
      Prediction details unavailable · Retry
    </Link>
  );

  return (
    <section className="scenario-parameters">
      <div className="scenario-parameters__header">
        <h2>Parameters</h2>
      </div>

      <dl className="scenario-parameters__list">
        {parameters.map((parameter) => (
          <div className="scenario-parameters__row" key={parameter.label}>
            <dt>
              <span aria-hidden="true" />
              {parameter.label}
            </dt>

            <dd>{parameter.value}</dd>
          </div>
        ))}

        <div className="scenario-parameters__row">
          <dt>
            <span aria-hidden="true" />
            Marine Prediction
          </dt>

          <dd>{predictionContent}</dd>
        </div>
      </dl>

      <div className="scenario-parameters__schedule">
        <h3>Piloting Speed Schedule</h3>

        {!pilotingSpeedSchedule?.length ? (
          <p>Not specified</p>
        ) : (
          <ul>
            {pilotingSpeedSchedule.map((period, index) => (
              <li key={`${period.start_hour}-${period.end_hour}-${index}`}>
                <span>
                  Hour {formatNumber(period.start_hour)}–{formatNumber(period.end_hour)}
                </span>
                <strong>{formatNumber(period.speed_knots)} knots</strong>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="scenario-parameters__metadata">
        <div className="scenario-parameters__dates">
          <span>
            CREATED: <strong>{formatDate(createdAt)}</strong>
          </span>

          <span>
            UPDATED: <strong>{formatDate(updatedAt)}</strong>
          </span>
        </div>
      </footer>
    </section>
  );
};

export default ScenarioParameters;
