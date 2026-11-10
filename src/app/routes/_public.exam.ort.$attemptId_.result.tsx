import { createFileRoute } from '@tanstack/react-router';
import { ExamResultPage } from '@/pages/result';
export const Route = createFileRoute('/_public/exam/ort/$attemptId_/result')({
  component: ExamResultPage,
});
