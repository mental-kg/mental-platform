import { isComplete, planQueue, type StudyPlan } from '@/entities/study-plan';

export function nextPlanTask(plan: StudyPlan) {
  return planQueue(plan, 'all').find((task) => !isComplete(task));
}
