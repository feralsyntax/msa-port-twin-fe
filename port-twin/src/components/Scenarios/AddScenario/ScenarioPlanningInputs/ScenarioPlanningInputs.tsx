import { useEffect, useMemo, useState } from 'react';
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormClearErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form';

import type { ScenarioCreateUpdateRequest } from '../../../../api/models';
import { ArrivalSourceEnum, type MarinePrediction } from '../../../../api/models';
import { useGetMarinePredictions } from '../../../../hooks/predictions/useGetMarinePredictions';
import { Link } from 'react-router-dom';
import { routes } from '../../../../utils/routes';

import './ScenarioPlanningInputs.scss';

interface ScenarioPlanningInputsProps {
  control: Control<ScenarioCreateUpdateRequest>;
  register: UseFormRegister<ScenarioCreateUpdateRequest>;
  errors: FieldErrors<ScenarioCreateUpdateRequest>;
  setValue: UseFormSetValue<ScenarioCreateUpdateRequest>;
  clearErrors: UseFormClearErrors<ScenarioCreateUpdateRequest>;
}

const getLatestCompletedPrediction = (predictions: MarinePrediction[]) =>
  [...predictions]
    .filter((prediction) => prediction.status === 'completed')
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];

const formatPredictionDate = (value: string) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'UTC',
      });
};

const ScenarioPlanningInputs = ({
  control,
  register,
  errors,
  setValue,
  clearErrors,
}: ScenarioPlanningInputsProps) => {
  const predictionsQuery = useGetMarinePredictions(1, true);
  const [hasChosenPrediction, setHasChosenPrediction] = useState(false);

  const arrivalSource = useWatch({
    control,
    name: 'parameters.arrival_source',
  });

  const simulationHours = useWatch({
    control,
    name: 'parameters.simulation_hours',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'parameters.nominal_piloting_speed_schedule',
  });

  const completedPredictions = useMemo(
    () =>
      (predictionsQuery.data?.results ?? [])
        .filter((prediction) => prediction.status === 'completed')
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    [predictionsQuery.data],
  );

  useEffect(() => {
    if (!predictionsQuery.isSuccess || hasChosenPrediction) {
      return;
    }

    const latestPrediction = getLatestCompletedPrediction(predictionsQuery.data.results);

    if (latestPrediction) {
      setValue('parameters.marine_prediction_id', latestPrediction.id, { shouldDirty: false });
    }
  }, [predictionsQuery.isSuccess, predictionsQuery.data, hasChosenPrediction, setValue]);

  const scheduleErrors = errors.parameters?.nominal_piloting_speed_schedule;

  const clearScheduleErrors = () => {
    clearErrors('parameters.nominal_piloting_speed_schedule');
  };

  return (
    <section className="scenario-planning">
      <div className="scenario-planning__header">
        <div className="scenario-planning__title">
          <span className="material-symbols-outlined">route</span>
          <h2>Marine & Planning Inputs</h2>
        </div>

        <span className="scenario-planning__section-number">SEC:03</span>
      </div>

      <div className="scenario-planning__fields">
        <div className="scenario-planning__field">
          <label htmlFor="marine-prediction">Marine Prediction</label>

          <div className="scenario-planning__select-wrapper">
            <select
              id="marine-prediction"
              {...register('parameters.marine_prediction_id', {
                setValueAs: (value: string) => (value === '' ? undefined : value),
                onChange: () => {
                  setHasChosenPrediction(true);
                },
              })}
            >
              <option value="">None</option>

              {completedPredictions.map((prediction) => (
                <option key={prediction.id} value={prediction.id}>
                  {prediction.model_version} · {formatPredictionDate(prediction.created_at)}
                </option>
              ))}
            </select>

            <span className="material-symbols-outlined">unfold_more</span>
          </div>

          {predictionsQuery.isPending && <small>Loading completed predictions...</small>}

          {predictionsQuery.isError && (
            <small className="form-error" role="alert">
              Could not load marine predictions. You can still create a scenario without linking
              one.
            </small>
          )}

          {predictionsQuery.isSuccess && completedPredictions.length === 0 && (
            <small>
              No completed predictions are available.{' '}
              <Link to={routes.predictionNew()}>Create a marine prediction</Link>
            </small>
          )}

          {errors.parameters?.marine_prediction_id?.message && (
            <small className="form-error">{errors.parameters.marine_prediction_id.message}</small>
          )}
        </div>

        <div className="scenario-planning__field">
          <label htmlFor="arrival-source">Arrival Source</label>

          <div className="scenario-planning__select-wrapper">
            <select
              id="arrival-source"
              {...register('parameters.arrival_source', {
                required: 'Select an arrival source.',
                onChange: clearScheduleErrors,
              })}
            >
              <option value={ArrivalSourceEnum.fixed}>Fixed</option>
              <option value={ArrivalSourceEnum.ais}>AIS</option>
              <option value={ArrivalSourceEnum.stochastic}>Stochastic</option>
            </select>

            <span className="material-symbols-outlined">unfold_more</span>
          </div>

          <small>
            {arrivalSource === ArrivalSourceEnum.ais
              ? 'Use recorded AIS vessel arrivals as the arrival source.'
              : arrivalSource === ArrivalSourceEnum.stochastic
                ? 'Generate randomized vessel arrivals using the configured seed.'
                : 'Use the configured expected arrivals and arrival interval.'}
          </small>

          {errors.parameters?.arrival_source?.message && (
            <small className="form-error">{errors.parameters.arrival_source.message}</small>
          )}
        </div>

        {arrivalSource === ArrivalSourceEnum.stochastic && (
          <div className="scenario-planning__field">
            <label htmlFor="random-seed">Random Seed</label>

            <input
              id="random-seed"
              type="number"
              min={0}
              step={1}
              placeholder="e.g. 42"
              {...register('parameters.random_seed', {
                setValueAs: (value: string) => (value === '' ? undefined : Number(value)),
                validate: (value) =>
                  value == null ||
                  (Number.isInteger(value) && value >= 0) ||
                  'Enter a non-negative whole number.',
              })}
            />

            <small>Optional. Use the same seed to reproduce a stochastic arrival sequence.</small>

            {errors.parameters?.random_seed?.message && (
              <small className="form-error">{errors.parameters.random_seed.message}</small>
            )}
          </div>
        )}
      </div>

      <div className="scenario-planning__schedule">
        <div className="scenario-planning__schedule-header">
          <div>
            <h3>Piloting Speed Schedule</h3>
            <p>Define nominal vessel piloting speeds for periods within the simulation.</p>
          </div>

          <button
            type="button"
            className="scenario-planning__add-button"
            onClick={() => {
              append({
                start_hour: 0,
                end_hour: Math.min(12, simulationHours || 48),
                speed_knots: 8,
              });
            }}
          >
            <span className="material-symbols-outlined">add</span>
            Add Period
          </button>
        </div>

        {fields.length === 0 ? (
          <p className="scenario-planning__empty">
            No speed periods configured. Add a period to define a piloting speed schedule.
          </p>
        ) : (
          <div className="scenario-planning__schedule-rows">
            {fields.map((field, index) => (
              <div className="scenario-planning__schedule-row" key={field.id}>
                <div className="scenario-planning__schedule-field">
                  <label htmlFor={`schedule-start-${index}`}>Start Hour</label>

                  <input
                    id={`schedule-start-${index}`}
                    type="number"
                    min={0}
                    step="any"
                    {...register(`parameters.nominal_piloting_speed_schedule.${index}.start_hour`, {
                      valueAsNumber: true,
                      onChange: clearScheduleErrors,
                    })}
                  />

                  {scheduleErrors?.[index]?.start_hour?.message && (
                    <small className="form-error">
                      {scheduleErrors[index]?.start_hour?.message}
                    </small>
                  )}
                </div>

                <div className="scenario-planning__schedule-field">
                  <label htmlFor={`schedule-end-${index}`}>End Hour</label>

                  <input
                    id={`schedule-end-${index}`}
                    type="number"
                    min={0}
                    step="any"
                    {...register(`parameters.nominal_piloting_speed_schedule.${index}.end_hour`, {
                      valueAsNumber: true,
                      onChange: clearScheduleErrors,
                    })}
                  />

                  {scheduleErrors?.[index]?.end_hour?.message && (
                    <small className="form-error">{scheduleErrors[index]?.end_hour?.message}</small>
                  )}
                </div>

                <div className="scenario-planning__schedule-field">
                  <label htmlFor={`schedule-speed-${index}`}>Speed (knots)</label>

                  <input
                    id={`schedule-speed-${index}`}
                    type="number"
                    min={0}
                    step="any"
                    {...register(
                      `parameters.nominal_piloting_speed_schedule.${index}.speed_knots`,
                      {
                        valueAsNumber: true,
                        onChange: clearScheduleErrors,
                      },
                    )}
                  />

                  {scheduleErrors?.[index]?.speed_knots?.message && (
                    <small className="form-error">
                      {scheduleErrors[index]?.speed_knots?.message}
                    </small>
                  )}
                </div>

                <button
                  type="button"
                  className="scenario-planning__remove-button"
                  aria-label={`Remove speed period ${index + 1}`}
                  onClick={() => {
                    remove(index);
                    clearScheduleErrors();
                  }}
                >
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {errors.parameters?.nominal_piloting_speed_schedule?.message && (
          <p className="form-error">{errors.parameters.nominal_piloting_speed_schedule.message}</p>
        )}

        <small className="scenario-planning__schedule-hint">
          Hours are measured from the start of the simulation. Adjacent periods are allowed;
          overlapping periods are not.
        </small>
      </div>
    </section>
  );
};

export default ScenarioPlanningInputs;
