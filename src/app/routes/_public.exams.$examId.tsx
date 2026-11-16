import { createFileRoute } from '@tanstack/react-router';
import { UpcomingExamPage } from '@/pages/exam-catalog';
import { pageHead } from '../lib/page-head';
export const Route = createFileRoute('/_public/exams/$examId')({
  head: () => pageHead('Пробный ОРТ онлайн'),
  component: ExamPreview,
});
function ExamPreview() {
  const { examId } = Route.useParams();
  return <UpcomingExamPage examId={examId} />;
}
