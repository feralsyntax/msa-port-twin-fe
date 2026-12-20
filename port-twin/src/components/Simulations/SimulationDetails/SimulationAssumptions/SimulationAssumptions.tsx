import { Link } from 'react-router-dom';

import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';
import { guardMarineConditions, guardPilotingSpeedSchedule } from '../../../../utils/apiDataGuards';
import { routes } from '../../../../utils/routes';

import './SimulationAssumptions.scss';

interface SimulationAssumptionsProps {
  marineConditions: unknown;
  speedSchedule: unknown;
}

const SimulationAssumptions = ({ marineConditions, speedSchedule }: SimulationAssumptionsProps) => {
  const marine = guardMarineConditions(marineConditions);
  const speeds = guardPilotingSpeedSchedule(speedSchedule);

  return (
    <section className="simulation-assumptions">
      <div className="simulation-assumptions__header">
        <div>
          <h3>Simulation Assumptions</h3>
          <p>Marine inputs and configured nominal piloting speeds.</p>
        </div>
      </div>

      <div className="simulation-assumptions__grid">
        <article className="simulation-assumptions__section">
          <div className="simulation-assumptions__section-header">
            <h4>Marine Conditions</h4>
            <ProvenanceBadge value={marine.recognised ? 'ai-estimate' : null} />
          </div>

          {marine.recognised ? (
            <>
              <div className="simulation-assumptions__metrics">
                <div>
                  <span>Prediction model</span>
                  <strong>{marine.value.model_version ?? 'Not available'}</strong>
                </div>
                <div>
                  <span>Contract version</span>
                  <strong>{marine.value.contract_version ?? 'Not available'}</strong>
                </div>
                <div>
                  <span>Hourly records</span>
                  <strong>{marine.value.hourly_conditions.length}</strong>
                </div>
              </div>

              {marine.value.description && (
                <p className="simulation-assumptions__description">{marine.value.description}</p>
              )}

              {marine.value.prediction_id ? (
                <Link
                  className="simulation-assumptions__link"
                  to={routes.predictionDetails(marine.value.prediction_id)}
                >
                  View marine prediction
                  <span className="material-symbols-outlined">arrow_forward</span>
                </Link>
              ) : (
                <p className="simulation-assumptions__muted">Prediction reference not available.</p>
              )}
            </>
          ) : (
            <p className="simulation-assumptions__muted">
              Marine conditions not available or in an unsupported format.
            </p>
          )}
        </article>

        <article className="simulation-assumptions__section">
          <div className="simulation-assumptions__section-header">
            <h4>Nominal Piloting Speeds</h4>
            <ProvenanceBadge value="assumed" />
          </div>

          {speeds.recognised ? (
            <>
              <p className="simulation-assumptions__muted">
                {speeds.value.label ?? 'Configured nominal speed assumptions'}
              </p>

              <div className="simulation-assumptions__table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Start</th>
                      <th>End</th>
                      <th>Speed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {speeds.value.periods.map((period) => (
                      <tr key={`${period.start_hour}`}>
                        <td>T+{period.start_hour} h</td>
                        <td>T+{period.end_hour} h</td>
                        <td>{period.speed_knots.toFixed(1)} kn</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {speeds.value.description && (
                <p className="simulation-assumptions__description">{speeds.value.description}</p>
              )}
            </>
          ) : (
            <p className="simulation-assumptions__muted">
              Nominal piloting speed assumptions not available or in an unsupported format.
            </p>
          )}

          <p className="simulation-assumptions__disclaimer">
            Planning assumptions only. Not navigational advice or current-adjusted speed
            recommendations.
          </p>
        </article>
      </div>
    </section>
  );
};

export default SimulationAssumptions;
