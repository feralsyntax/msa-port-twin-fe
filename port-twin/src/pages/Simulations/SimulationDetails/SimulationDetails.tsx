import { useParams } from 'react-router-dom';

import TopBar from '../../../components/Common/TopBar/TopBar';
import SimulatedDataBanner from '../../../components/Simulations/SimulationDetails/SimulatedDataBanner/SimulatedDataBanner';
import SimulationIdentityHeader from '../../../components/Simulations/SimulationDetails/SimulationIdentityHeader/SimulationIdentityHeader';
import SimulationMetricCards from '../../../components/Simulations/SimulationDetails/SimulationMetricCards/SimulationMetricCards';
import ScheduleComparison from '../../../components/Simulations/SimulationDetails/ScheduleComparison/ScheduleComparison';
import BerthSchedule from '../../../components/Simulations/SimulationDetails/BerthSchedule/BerthSchedule';
import VesselQueueImpact from '../../../components/Simulations/SimulationDetails/VesselQueueImpact/VesselQueueImpact';
import SimulationDetailsFooter from '../../../components/Simulations/SimulationDetails/SimulationDetailsFooter/SimulationDetailsFooter';
import ServerErrors from '../../../components/errors/ServerErrors';
import { parseApiError } from '../../../utils/apiError';

import useGetSimulationDetails from '../../../hooks/simulations/useGetSimulationDetails';
import { useGetAllVessels } from '../../../hooks/vessels/useGetAllVessels';
import { routes } from '../../../utils/routes';
import SimulationAssumptions from '../../../components/Simulations/SimulationDetails/SimulationAssumptions/SimulationAssumptions';
import CraneSchedule from '../../../components/Simulations/SimulationDetails/CraneSchedule/CraneSchedule';

import './SimulationDetails.scss';

const SimulationDetailsPage = () => {
  const { simulationId } = useParams<{ simulationId: string }>();
  const id = simulationId ?? '';

  const {
    data: simulation,
    isPending,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetSimulationDetails(id);

  const { data: vessels = [] } = useGetAllVessels(Boolean(id));

  const parsedError = isError ? parseApiError(error) : null;

  if (!id) {
    return (
      <main className="sim-details-page">
        <TopBar
          breadcrumb={{ label: 'Simulations', to: routes.simulations() }}
          showSearch={false}
        />
        <div className="sim-details-page__content">
          <p role="alert">No simulation ID was provided.</p>
        </div>
      </main>
    );
  }

  const showBlockingState = isPending || isError || parsedError != null || !simulation;

  if (showBlockingState) {
    return (
      <main className="sim-details-page">
        <TopBar
          breadcrumb={{ label: 'Simulations', to: routes.simulations() }}
          current={simulation?.id}
          showSearch={false}
          action={
            <button type="button" className="app-topbar__action">
              <span className="material-symbols-outlined">compare_arrows</span>
              <span>Compare Runs</span>
            </button>
          }
        />
        <div className="sim-details-page__content">
          <ServerErrors
            isPending={isPending}
            isError={isError}
            isFetching={isFetching}
            parsedError={parsedError}
            refetch={refetch}
            requestedData="simulation details"
            noData={!isPending && !isError && !simulation}
          />
        </div>
      </main>
    );
  }

  return (
    <div className="sim-details-page">
      <TopBar
        breadcrumb={{ label: 'Simulations', to: routes.simulations() }}
        current={simulation.id}
        showSearch={false}
        action={
          <button type="button" className="app-topbar__action">
            <span className="material-symbols-outlined">compare_arrows</span>
            <span>Compare Runs</span>
          </button>
        }
      />

      <SimulatedDataBanner value={simulation} />

      <div className="sim-details-page__content">
        <SimulationIdentityHeader simulation={simulation} />

        <SimulationMetricCards
          summary={simulation.summary}
          baselineSummary={simulation.baseline_summary}
          queueTimeline={simulation.queue_timeline}
        />

        <SimulationAssumptions
          marineConditions={simulation.marine_conditions}
          speedSchedule={simulation.nominal_piloting_speed_schedule}
        />

        <CraneSchedule value={simulation.crane_schedule} />

        <ScheduleComparison
          baselineSummary={simulation.baseline_summary}
          baselineVesselResults={simulation.baseline_vessel_results}
          policyComparison={simulation.policy_comparison}
          optimisedSummary={simulation.summary}
          optimisedVesselResults={simulation.vessel_results}
          vessels={vessels}
        />

        <BerthSchedule vesselResults={simulation.vessel_results} />

        <VesselQueueImpact vesselResults={simulation.vessel_results} />

        <SimulationDetailsFooter simulationId={simulation.id} />
      </div>
    </div>
  );
};

export default SimulationDetailsPage;
