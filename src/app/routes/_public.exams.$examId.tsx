import { createFileRoute } from '@tanstack/react-router';
import { UpcomingExamPage } from '@/pages/exam-catalog';
export const Route = createFileRoute('/_public/exams/$examId')({
  component: ExamPreview,
});
function ExamPreview() {
  const { examId } = Route.useParams();
  return <UpcomingExamPage examId={examId} />;
}
