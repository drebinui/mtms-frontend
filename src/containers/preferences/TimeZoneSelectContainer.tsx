import { useTimeZone } from '../../shared/dates/time-zone';
import { TimeZoneSelect } from '../../shared/ui/TimeZoneSelect';
export function TimeZoneSelectContainer() {
  return <TimeZoneSelect {...useTimeZone()} />;
}
