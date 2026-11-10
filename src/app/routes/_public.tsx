import { createFileRoute } from '@tanstack/react-router';
import { PublicExamLayout } from '../layout/public-exam-layout';

export const Route = createFileRoute('/_public')({
  component: PublicExamLayout,
});
