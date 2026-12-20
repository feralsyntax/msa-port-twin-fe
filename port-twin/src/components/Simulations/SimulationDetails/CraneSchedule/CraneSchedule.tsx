import { guardCraneSchedule } from '../../../../utils/apiDataGuards';
import ProvenanceBadge from '../../../Common/ProvenanceBadge/ProvenanceBadge';

import './CraneSchedule.scss';

interface CraneScheduleProps {
  value: unknown;
}

const getVesselLabel = (id: string) => {
  const match = id.match(/-arrival-(\d+)$/i);
  return match ? `Arrival ${match[1]}` : id.slice(0, 12);
};

const CraneSchedule = ({ value }: CraneScheduleProps) => {
  const schedule = guardCraneSchedule(value);

  if (!schedule.recognised || schedule.value.assignments.length === 0) {
    return (
      <section className="crane-schedule">
        <div className="crane-schedule__header">
          <h3>Crane Allocation Schedule</h3>
          <ProvenanceBadge value="simulated" />
        </div>
        <p className="crane-schedule__empty">Crane allocation schedule not available.</p>
      </section>
    );
  }

  const assignments = [...schedule.value.assignments].sort(
    (a, b) => a.crane_id - b.crane_id || a.start_hour - b.start_hour,
  );

  const craneIds = [...new Set(assignments.map((item) => item.crane_id))].sort((a, b) => a - b);

  return (
    <section className="crane-schedule">
      <div className="crane-schedule__header">
        <div>
          <h3>Crane Allocation Schedule</h3>
          <p>Crane assignments across the simulation period.</p>
        </div>
        <ProvenanceBadge value="simulated" />
      </div>

      <div className="crane-schedule__table-wrap">
        <table>
          <thead>
            <tr>
              <th>Crane</th>
              <th>Vessel</th>
              <th>Start</th>
              <th>End</th>
              <th>Duration</th>
              <th>Berth</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((assignment) => (
              <tr key={`${assignment.crane_id}-${assignment.vessel_id}`}>
                <td>Crane {assignment.crane_id + 1}</td>
                <td>{getVesselLabel(assignment.vessel_id)}</td>
                <td>T+{assignment.start_hour.toFixed(1)} h</td>
                <td>T+{assignment.end_hour.toFixed(1)} h</td>
                <td>{(assignment.end_hour - assignment.start_hour).toFixed(1)} h</td>
                <td>{assignment.berth_id.slice(0, 8)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="crane-schedule__footnote">
        {craneIds.length} cranes · {assignments.length} assignments
      </p>
    </section>
  );
};

export default CraneSchedule;
