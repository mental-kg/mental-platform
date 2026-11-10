import { createFileRoute } from '@tanstack/react-router';
import { ExamIntroPage } from '@/pages/intro';
export const Route = createFileRoute('/_public/exam/ort/')({
  component: ExamIntroPage,
});
