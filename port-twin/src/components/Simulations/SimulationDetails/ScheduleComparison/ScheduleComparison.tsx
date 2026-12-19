import { useMemo, useState } from 'react';
import type { SimulationSummary } from '../../../../api/models/simulationSummary';
import type { VesselResults } from '../../../../api/models/vesselResults';
import type { VesselResponse } from '../../../../api/models/vesselResponse';
import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';
import './ScheduleComparison.scss';

interface MetricMap {
  [key: string]: number;
}

interface PolicyComparison {
  baseline: MetricMap;
  optimised: MetricMap;
  optimised_minus_baseline: MetricMap;
}

interface ScheduleComparisonProps {
  baselineSummary: unknown;
  baselineVesselResults: unknown;
  policyComparison: unknown;
  optimisedSummary: SimulationSummary | null;
  optimisedVesselResults: VesselResults | null;
  vessels: VesselResponse[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isMetricMap = (value: unknown): value is MetricMap =>
  isRecord(value) &&
  Object.values(value).every((item) => typeof item === 'number' && Number.isFinite(item));

const isSimulationSummary = (value: unknown): value is SimulationSummary =>
  isRecord(value) &&
  [
    'total_arrivals',
    'vessels_served',
    'vessels_waiting',
    'vessels_in_service',
    'average_waiting_hours',
    'average_turnaround_hours',
    'berth_utilization_percent',
  ].every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]));

const isPolicyComparison = (value: unknown): value is PolicyComparison =>
  isRecord(value) &&
  isMetricMap(value.baseline) &&
  isMetricMap(value.optimised) &&
  isMetricMap(value.optimised_minus_baseline);

const isVesselResults = (value: unknown): value is VesselResults =>
  isRecord(value) && Array.isArray(value.vessels);

const formatNumber = (value: number, decimals = 1) => Number(value.toFixed(decimals)).toString();

const formatDelta = (value: number, suffix = '') => {
  const formatted = formatNumber(Math.abs(value));
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';

  return `${sign}${formatted}${suffix}`;
};

const getArrivalLabel = (vesselId: string) => {
  const match = vesselId.match(/-arrival-(\d+)$/i);

  return match ? `Arrival ${match[1]}` : vesselId.slice(0, 12);
};

const getBerthLabel = (berthId: string | null) => (berthId ? berthId.slice(0, 8) : 'Unassigned');

const formatWaiting = (hours: number | null | undefined) =>
  hours == null ? '—' : `${formatNumber(hours)} h`;

const ScheduleComparison = ({
  baselineSummary,
  baselineVesselResults,
  policyComparison,
  optimisedSummary,
  optimisedVesselResults,
  vessels,
}: ScheduleComparisonProps) => {
  const [changedOnly, setChangedOnly] = useState(false);

  const vesselNames = useMemo(
    () => new Map(vessels.map((vessel) => [vessel.id, vessel.name])),
    [vessels],
  );

  const baselineAvailable =
    isSimulationSummary(baselineSummary) &&
    isPolicyComparison(policyComparison) &&
    isSimulationSummary(optimisedSummary);

  const baselineVesselsAvailable =
    isVesselResults(baselineVesselResults) && optimisedVesselResults !== null;

  const metricRows = useMemo(() => {
    if (
      !baselineAvailable ||
      !isSimulationSummary(baselineSummary) ||
      !isSimulationSummary(optimisedSummary) ||
      !isPolicyComparison(policyComparison)
    ) {
      return [];
    }

    const definitions = [
      {
        key: 'average_waiting_hours',
        label: 'Average waiting time',
        suffix: ' h',
        decimals: 2,
        lowerIsBetter: true,
      },
      {
        key: 'average_turnaround_hours',
        label: 'Average turnaround time',
        suffix: ' h',
        decimals: 2,
        lowerIsBetter: true,
      },
      {
        key: 'vessels_served',
        label: 'Vessels served',
        suffix: '',
        decimals: 0,
        lowerIsBetter: false,
      },
      {
        key: 'vessels_waiting',
        label: 'Vessels still waiting',
        suffix: '',
        decimals: 0,
        lowerIsBetter: true,
      },
      {
        key: 'berth_utilization_percent',
        label: 'Berth utilisation',
        suffix: '%',
        deltaSuffix: ' pp',
        decimals: 2,
        lowerIsBetter: false,
      },
    ];

    return definitions.map((definition) => {
      const baseline = baselineSummary[definition.key as keyof SimulationSummary] as number;
      const optimised = optimisedSummary[definition.key as keyof SimulationSummary] as number;

      const persistedDelta = policyComparison.optimised_minus_baseline[definition.key];

      const delta =
        typeof persistedDelta === 'number' && Number.isFinite(persistedDelta)
          ? persistedDelta
          : optimised - baseline;

      return {
        ...definition,
        baseline,
        optimised,
        delta,
      };
    });
  }, [baselineAvailable, baselineSummary, optimisedSummary, policyComparison]);

  const changedVessels = useMemo(() => {
    if (
      !baselineVesselsAvailable ||
      !isVesselResults(baselineVesselResults) ||
      !optimisedVesselResults
    ) {
      return [];
    }

    const baselineMap = new Map(
      baselineVesselResults.vessels.map((vessel) => [vessel.vessel_id, vessel]),
    );

    const optimisedMap = new Map(
      optimisedVesselResults.vessels.map((vessel) => [vessel.vessel_id, vessel]),
    );

    const vesselIds = new Set([...baselineMap.keys(), ...optimisedMap.keys()]);

    return [...vesselIds]
      .map((vesselId) => {
        const baseline = baselineMap.get(vesselId);
        const optimised = optimisedMap.get(vesselId);

        const berthChanged = baseline?.berth_id !== optimised?.berth_id;

        const serviceOrderChanged = baseline?.service_order !== optimised?.service_order;

        const waitingChanged = baseline?.waiting_hours !== optimised?.waiting_hours;

        const changed =
          !baseline || !optimised || berthChanged || serviceOrderChanged || waitingChanged;

        return {
          vesselId,
          name: vesselNames.get(vesselId) ?? getArrivalLabel(vesselId),
          baseline,
          optimised,
          berthChanged,
          serviceOrderChanged,
          waitingChanged,
          changed,
        };
      })
      .filter((vessel) => !changedOnly || vessel.changed)
      .sort((a, b) => {
        const aArrival = a.optimised?.arrival_hour ?? a.baseline?.arrival_hour ?? 0;
        const bArrival = b.optimised?.arrival_hour ?? b.baseline?.arrival_hour ?? 0;

        return aArrival - bArrival;
      });
  }, [
    baselineVesselResults,
    optimisedVesselResults,
    baselineVesselsAvailable,
    vesselNames,
    changedOnly,
  ]);

  return (
    <section className="schedule-comparison">
      <div className="schedule-comparison__header">
        <div>
          <h3 className="schedule-comparison__title">Baseline vs Optimised Schedule</h3>
          <p className="schedule-comparison__description">
            See how the optimiser changed the simulated vessel schedule.
          </p>
        </div>
        <ProvenanceBadge value={optimisedSummary} context="simulation" />
      </div>

      {!baselineAvailable ? (
        <p className="schedule-comparison__empty" role="status">
          Baseline comparison is unavailable for this simulation run.
        </p>
      ) : (
        <>
          <div className="schedule-comparison__scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">METRIC</th>
                  <th scope="col">BASELINE</th>
                  <th scope="col">OPTIMISED</th>
                  <th scope="col">DIFFERENCE</th>
                </tr>
              </thead>
              <tbody>
                {metricRows.map((metric) => {
                  const improved = metric.lowerIsBetter ? metric.delta < 0 : false;

                  const worsened = metric.lowerIsBetter ? metric.delta > 0 : false;

                  return (
                    <tr key={metric.key}>
                      <td>{metric.label}</td>
                      <td className="schedule-comparison__mono">
                        {formatNumber(metric.baseline, metric.decimals)}
                        {metric.suffix}
                      </td>
                      <td className="schedule-comparison__mono">
                        {formatNumber(metric.optimised, metric.decimals)}
                        {metric.suffix}
                      </td>
                      <td
                        className={`schedule-comparison__delta ${
                          metric.key === 'berth_utilization_percent'
                            ? 'schedule-comparison__delta--neutral'
                            : improved
                              ? 'schedule-comparison__delta--improved'
                              : worsened
                                ? 'schedule-comparison__delta--worsened'
                                : 'schedule-comparison__delta--neutral'
                        }`}
                      >
                        {formatDelta(metric.delta, metric.deltaSuffix ?? metric.suffix)}
                        {metric.key !== 'berth_utilization_percent' && (
                          <span>
                            {improved ? ' Improved' : worsened ? ' Worsened' : ' Unchanged'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="schedule-comparison__note">
            Baseline retains the original berth-allocation policy. Both schedules are simulated
            estimates, not measured port performance. Negative differences indicate lower optimised
            values.
          </p>

          <div className="schedule-comparison__vessels">
            <div className="schedule-comparison__vessels-header">
              <div>
                <h4>Vessel Schedule Changes</h4>
                <p>Vessels affected by the optimised allocation.</p>
              </div>

              <label className="schedule-comparison__filter">
                <input
                  type="checkbox"
                  checked={changedOnly}
                  onChange={(event) => setChangedOnly(event.target.checked)}
                />
                Changed only
              </label>
            </div>

            {!baselineVesselsAvailable ? (
              <p className="schedule-comparison__empty" role="status">
                Vessel-level baseline comparison is unavailable.
              </p>
            ) : (
              <div className="schedule-comparison__scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">VESSEL</th>
                      <th scope="col">BERTH</th>
                      <th scope="col">SERVICE ORDER</th>
                      <th scope="col">WAITING TIME</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changedVessels.length > 0 ? (
                      changedVessels.map((vessel) => (
                        <tr key={vessel.vesselId}>
                          <td>{vessel.name}</td>
                          <td>
                            {vessel.baseline && vessel.optimised
                              ? vessel.berthChanged
                                ? `${getBerthLabel(vessel.baseline.berth_id)} → ${getBerthLabel(vessel.optimised.berth_id)}`
                                : getBerthLabel(vessel.optimised.berth_id)
                              : '—'}
                          </td>
                          <td>
                            {vessel.baseline && vessel.optimised
                              ? vessel.serviceOrderChanged
                                ? `${vessel.baseline.service_order ?? '—'} → ${vessel.optimised.service_order ?? '—'}`
                                : (vessel.optimised.service_order ?? '—')
                              : '—'}
                          </td>
                          <td>
                            {vessel.baseline && vessel.optimised
                              ? vessel.waitingChanged
                                ? `${formatWaiting(vessel.baseline.waiting_hours)} → ${formatWaiting(vessel.optimised.waiting_hours)}`
                                : formatWaiting(vessel.optimised.waiting_hours)
                              : '—'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4}>
                          {changedOnly
                            ? 'No vessels were affected by the optimisation.'
                            : 'No vessel results are available.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default ScheduleComparison;
