import { createFileRoute } from '@tanstack/react-router';
import { ExamSessionPage } from '@/pages/session';
export const Route = createFileRoute('/_public/exam/ort/$attemptId')({
  component: ExamSessionPage,
});
