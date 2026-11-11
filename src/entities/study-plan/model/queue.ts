import type { PlanTask, StudyPlan, PlanStatus } from './schema';

export const statusLabels: Record<PlanStatus, string> = {
  new: 'Не начато',
  attempted: 'Нужна практика',
  familiar: 'Знакомо',
  proficient: 'Освоено',
  mastered: 'Закреплено',
};
export const kindLabels = {
  theory: 'Теория',
  exercise: 'Практика',
  quiz: 'Проверка',
};
export const isComplete = (task: PlanTask) =>
  ['proficient', 'mastered'].includes(task.status);
export function dateAfter(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${String(value.getFullYear())}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}
export function planQueue(plan: StudyPlan, mission: string, subject = 'all') {
  return plan.tasks
    .filter((task) => {
      if (subject !== 'all' && task.subject !== subject) return false;
      if (mission === 'daily') return task.due <= dateAfter(plan.today, 1);
      if (mission === 'weekly') return task.due <= dateAfter(plan.today, 7);
      return mission === 'all' || task.unitId === mission;
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}
export function dueLabel(task: PlanTask, today: string) {
  if (task.due < today) return isComplete(task) ? 'Завершено' : 'Срок прошёл';
  if (task.due === today) return 'Сегодня';
  if (task.due === dateAfter(today, 1)) return 'Завтра';
  return new Intl.DateTimeFormat('ru', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${task.due}T12:00:00`));
}
