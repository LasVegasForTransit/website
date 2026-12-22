import { t } from '@lasvegasfortransit/platform-core/messages';
import type { StaffTask } from '@lasvegasfortransit/platform-storage/volunteer-tasks';
import { deadline, type Deadline } from './volunteers';

export function taskPerson(task: StaffTask): string {
  return (
    [task.givenName, task.familyName].filter(Boolean).join(' ') ||
    (task.email ?? t('staff.common.nameNotRecorded'))
  );
}
/** When it is due, or that it is finished and needs a check. */
export function taskDeadline(task: StaffTask): Deadline {
  switch (task.state) {
    case 'submitted':
      return { label: t('staff.tasks.finished'), tone: 'attention' };
    case 'done':
      return { label: t('staff.tasks.done'), tone: 'plain' };
    case 'released':
      return { label: t('staff.tasks.released'), tone: 'neutral' };
    case 'assigned':
      return deadline(task.dueOn);
  }
}
