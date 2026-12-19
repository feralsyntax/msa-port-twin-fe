import type { SimulationSummary } from '../../../../api/models/simulationSummary';
import './SimulationMetricCards.scss';
import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';

interface SimulationMetricCardsProps {
  summary: SimulationSummary | null;
  baselineSummary: unknown;
  queueTimeline:
    | {
        hour: number;
        vessels_waiting: number;
      }[]
    | null;
}

const isSimulationSummary = (value: unknown): value is SimulationSummary =>
  typeof value === 'object' &&
  value !== null &&
  [
    'total_arrivals',
    'vessels_served',
    'vessels_waiting',
    'vessels_in_service',
    'average_waiting_hours',
    'average_turnaround_hours',
    'berth_utilization_percent',
  ].every(
    (key) =>
      typeof (value as Record<string, unknown>)[key] === 'number' &&
      Number.isFinite((value as Record<string, number>)[key]),
  );

const formatNumber = (value: number, decimals = 1) => Number(value.toFixed(decimals)).toString();

const SimulationMetricCards = ({
  summary,
  baselineSummary,
  queueTimeline,
}: SimulationMetricCardsProps) => {
  if (!summary) {
    return (
      <section className="sim-metrics" aria-label="Simulation outcome metrics">
        <p>Simulation metrics are not available.</p>
      </section>
    );
  }

  const baseline = isSimulationSummary(baselineSummary) ? baselineSummary : null;

  const maxQueueLength = queueTimeline?.length
    ? Math.max(...queueTimeline.map((point) => point.vessels_waiting))
    : 0;

  const metrics = [
    {
      label: 'AVG WAIT TIME',
      value: `${formatNumber(summary.average_waiting_hours)} h`,
      baseline: baseline
        ? `Baseline: ${formatNumber(baseline.average_waiting_hours)} h`
        : 'Baseline unavailable',
    },
    {
      label: 'MAX QUEUE LENGTH',
      value: String(maxQueueLength),
      baseline: 'Not included in baseline summary',
    },
    {
      label: 'BERTH UTILIZATION',
      value: `${formatNumber(summary.berth_utilization_percent)}%`,
      baseline: baseline
        ? `Baseline: ${formatNumber(baseline.berth_utilization_percent)}%`
        : 'Baseline unavailable',
    },
    {
      label: 'VESSELS PROCESSED',
      value: `${summary.vessels_served} / ${summary.total_arrivals}`,
      baseline: baseline
        ? `Baseline: ${baseline.vessels_served} / ${baseline.total_arrivals}`
        : 'Baseline unavailable',
    },
  ];

  return (
    <section className="sim-metrics" aria-label="Simulation outcome metrics">
      {metrics.map((metric) => (
        <article key={metric.label} className="sim-metric-card">
          <div className="sim-metric-card__top">
            <span className="sim-metric-card__label">{metric.label}</span>
            <ProvenanceBadge value={summary} context="simulation" />
          </div>

          <div className="sim-metric-card__value">{metric.value}</div>

          <div className="sim-metric-card__footer">
            <span className="sim-metric-card__baseline">{metric.baseline}</span>
          </div>
        </article>
      ))}
    </section>
  );
};

export default SimulationMetricCards;
