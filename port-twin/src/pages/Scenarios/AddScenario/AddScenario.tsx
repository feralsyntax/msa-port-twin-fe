import { useNavigate } from 'react-router-dom';
import { useForm, type SubmitHandler, type Path } from 'react-hook-form';

import './AddScenario.scss';
import TopBar from '../../../components/Common/TopBar/TopBar';
import ScenarioPageHeader from '../../../components/Scenarios/AddScenario/ScenarioPageHeader/ScenarioPageHeader';
import ScenarioIdentity from '../../../components/Scenarios/AddScenario/ScenarioIdentity/ScenarioIdentity';
import SimulationParameters from '../../../components/Scenarios/AddScenario/SimulationParameters/SimulationParameters';
import ScenarioPlanningInputs from '../../../components/Scenarios/AddScenario/ScenarioPlanningInputs/ScenarioPlanningInputs';
import ScenarioActions from '../../../components/Scenarios/AddScenario/ScenarioActions/ScenarioActions';
import { useAddScenario } from '../../../hooks/scenarios/useAddScenario';
import type { ScenarioCreateUpdateRequest } from '../../../api/models';
import { getFieldErrors, hasFieldErrors, parseApiError } from '../../../utils/apiError';
import { routes } from '../../../utils/routes';

const SERVER_FIELD_PATHS = [
  'parameters.expected_vessel_arrivals',
  'parameters.arrival_interval_hours',
  'parameters.average_service_time_hours',
  'parameters.simulation_hours',
  'parameters.available_berths',
  'parameters.arrival_source',
  'parameters.random_seed',
  'parameters.marine_prediction_id',
  'parameters.nominal_piloting_speed_schedule',
  'name',
  'description',
  'status',
] as const satisfies ReadonlyArray<Path<ScenarioCreateUpdateRequest>>;

const SCHEDULE_ERROR_PATH =
  /^parameters\.nominal_piloting_speed_schedule(?:\.\d+(?:\.(?:start_hour|end_hour|speed_knots))?)?$/;

const AddScenarioPage = () => {
  const navigate = useNavigate();
  const createScenario = useAddScenario();

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ScenarioCreateUpdateRequest>({
    defaultValues: {
      name: '',
      description: '',
      status: 'draft',
      parameters: {
        expected_vessel_arrivals: 14,
        arrival_interval_hours: 3.5,
        average_service_time_hours: 8,
        simulation_hours: 48,
        available_berths: 2,
        arrival_source: 'fixed',
        nominal_piloting_speed_schedule: [],
      },
    },
  });

  const validateSchedule = (values: ScenarioCreateUpdateRequest): boolean => {
    const schedule = values.parameters.nominal_piloting_speed_schedule ?? [];

    let isValid = true;

    schedule.forEach((period, index) => {
      const basePath = `parameters.nominal_piloting_speed_schedule.${index}` as const;

      if (!Number.isFinite(period.start_hour) || period.start_hour < 0) {
        setError(`${basePath}.start_hour` as Path<ScenarioCreateUpdateRequest>, {
          type: 'validate',
          message: 'Start hour must be zero or greater.',
        });
        isValid = false;
      }

      if (!Number.isFinite(period.end_hour) || period.end_hour <= period.start_hour) {
        setError(`${basePath}.end_hour` as Path<ScenarioCreateUpdateRequest>, {
          type: 'validate',
          message: 'End hour must be greater than start hour.',
        });
        isValid = false;
      } else if (period.end_hour > values.parameters.simulation_hours) {
        setError(`${basePath}.end_hour` as Path<ScenarioCreateUpdateRequest>, {
          type: 'validate',
          message: `End hour cannot exceed the ${values.parameters.simulation_hours}-hour simulation.`,
        });
        isValid = false;
      }

      if (!Number.isFinite(period.speed_knots) || period.speed_knots <= 0) {
        setError(`${basePath}.speed_knots` as Path<ScenarioCreateUpdateRequest>, {
          type: 'validate',
          message: 'Speed must be greater than zero.',
        });
        isValid = false;
      }
    });

    const orderedPeriods = schedule
      .map((period, index) => ({ ...period, index }))
      .filter(
        (period) =>
          Number.isFinite(period.start_hour) &&
          Number.isFinite(period.end_hour) &&
          period.end_hour > period.start_hour,
      )
      .sort((a, b) => a.start_hour - b.start_hour);

    for (let index = 0; index < orderedPeriods.length; index += 1) {
      const current = orderedPeriods[index];

      for (let previousIndex = 0; previousIndex < index; previousIndex += 1) {
        const previous = orderedPeriods[previousIndex];

        if (current.start_hour < previous.end_hour) {
          setError(
            `parameters.nominal_piloting_speed_schedule.${current.index}.start_hour` as Path<ScenarioCreateUpdateRequest>,
            {
              type: 'validate',
              message: 'This period overlaps an earlier speed period.',
            },
          );

          isValid = false;
          break;
        }
      }
    }

    return isValid;
  };

  const applyServerFieldErrors = (error: unknown) => {
    const fields = getFieldErrors(error);

    for (const path of SERVER_FIELD_PATHS) {
      const message = fields[path];

      if (message) {
        setError(path, { type: 'server', message });
      }
    }

    for (const [path, message] of Object.entries(fields)) {
      if (SCHEDULE_ERROR_PATH.test(path) && message) {
        setError(path as Path<ScenarioCreateUpdateRequest>, {
          type: 'server',
          message,
        });
      }
    }
  };

  const onSubmit: SubmitHandler<ScenarioCreateUpdateRequest> = (values) => {
    clearErrors();
    createScenario.reset();

    if (!validateSchedule(values)) {
      return;
    }

    const parameters = { ...values.parameters };

    if (!parameters.marine_prediction_id) {
      delete parameters.marine_prediction_id;
    }

    if (parameters.arrival_source !== 'stochastic') {
      delete parameters.random_seed;
    }

    if (!parameters.nominal_piloting_speed_schedule?.length) {
      delete parameters.nominal_piloting_speed_schedule;
    }

    createScenario.mutate(
      {
        ...values,
        parameters,
      },
      {
        onSuccess: () => {
          navigate(routes.scenarios());
        },
        onError: (error) => {
          applyServerFieldErrors(error);
        },
      },
    );
  };

  const handleSaveDraft = handleSubmit((values) => {
    onSubmit({
      ...values,
      status: 'draft',
    });
  });

  const parsedError = createScenario.isError ? parseApiError(createScenario.error) : null;

  const fieldErrors = createScenario.isError ? getFieldErrors(createScenario.error) : {};

  const showFormBanner =
    createScenario.isError &&
    parsedError &&
    (!hasFieldErrors(fieldErrors) || Boolean(fieldErrors.non_field_errors));

  return (
    <div className="add-scenario-page">
      <TopBar
        breadcrumb={{ label: 'Scenarios', to: routes.scenarios() }}
        current="New"
        showSearch={false}
      />

      <div className="add-scenario-page__content">
        <ScenarioPageHeader />

        <form className="add-scenario-page__form" onSubmit={handleSubmit(onSubmit)} noValidate>
          {showFormBanner && (
            <div className="add-scenario-page__error" role="alert">
              <p className="add-scenario-page__error-title">Failed to create scenario</p>
              <p className="add-scenario-page__error-message">
                {fieldErrors.non_field_errors ?? parsedError.message}
              </p>
              {(parsedError.status != null || parsedError.code) && (
                <p className="add-scenario-page__error-meta">
                  {parsedError.status != null && <span>HTTP {parsedError.status}</span>}
                  {parsedError.status != null && parsedError.code ? ' · ' : null}
                  {parsedError.code && <span>{parsedError.code}</span>}
                </p>
              )}
            </div>
          )}

          <ScenarioIdentity register={register} errors={errors} />

          <SimulationParameters register={register} errors={errors} />

          <ScenarioPlanningInputs
            control={control}
            register={register}
            errors={errors}
            setValue={setValue}
            clearErrors={clearErrors}
          />

          <ScenarioActions
            onSaveDraft={handleSaveDraft}
            onCancel={() => navigate(routes.scenarios())}
            isSubmitting={isSubmitting || createScenario.isPending}
          />
        </form>
      </div>
    </div>
  );
};

export default AddScenarioPage;
