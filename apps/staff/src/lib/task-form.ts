import { TASK_DAYS } from '@lasvegasfortransit/platform-core/journey';
import { addDays, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { TASK_LIMITS, type NewTask } from '@lasvegasfortransit/platform-storage/volunteer-tasks';
import { field } from './forms';

/** The first and last day a lead can pick, and the one filled in for them. */
export function taskDays(now = new Date()): { min: string; max: string; usual: string } {
  const today = lasVegasDay(now);
  return { min: today, max: addDays(today, 365), usual: addDays(today, TASK_DAYS) };
}

/** The task a lead wrote in TaskFields. */
export function readTask(form: FormData): NewTask {
  return {
    title: field(form, 'task_title', TASK_LIMITS.title + 1),
    details: field(form, 'task_details', TASK_LIMITS.details + 1),
    dueOn: field(form, 'due_on', 10),
  };
}
