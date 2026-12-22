import { addDays, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import type { NewTask } from '../../src/volunteer-tasks';

/** A first task due a week after `now`, for accepting an application. */
export function firstTask(now = new Date()): NewTask {
  return {
    title: 'Help set up the November meeting',
    details: 'Arrive 30 minutes early and put out chairs.',
    dueOn: addDays(lasVegasDay(now), 7),
  };
}
