import type { Exam } from '@/entities/exam';
import type { Question } from '@/entities/question';
export const demoExam: Exam = {
  id: 'ort',
  title: 'Пробный ОРТ',
  description:
    'Короткая тренировочная попытка: математика, аналогии и понимание текста.',
  durationSeconds: 1200,
  questionCount: 6,
  demo: true,
  sections: [
    { id: 'math', title: 'Математика', questionCount: 2 },
    { id: 'analogy', title: 'Аналогии', questionCount: 2 },
    { id: 'reading', title: 'Понимание текста', questionCount: 2 },
  ],
};
export const demoQuestions: Question[] = [
  {
    id: 'q1',
    section: 'Математика',
    prompt:
      'В классе 30 учеников. 40% из них занимаются спортом. Сколько учеников занимаются спортом?',
    options: [
      { id: 'a', text: '10 учеников' },
      { id: 'b', text: '12 учеников' },
      { id: 'c', text: '15 учеников' },
      { id: 'd', text: '18 учеников' },
    ],
  },
  {
    id: 'q2',
    section: 'Математика',
    prompt: 'Если 3x + 7 = 22, чему равно x?',
    options: [
      { id: 'a', text: '3' },
      { id: 'b', text: '4' },
      { id: 'c', text: '5' },
      { id: 'd', text: '6' },
    ],
  },
  {
    id: 'q3',
    section: 'Аналогии',
    prompt:
      'Книга относится к чтению так же, как музыкальный инструмент относится к…',
    options: [
      { id: 'a', text: 'рисованию' },
      { id: 'b', text: 'вычислению' },
      { id: 'c', text: 'исполнению музыки' },
      { id: 'd', text: 'письму' },
    ],
  },
  {
    id: 'q4',
    section: 'Аналогии',
    prompt: 'Продолжите аналогию: семя — растение, яйцо — …',
    options: [
      { id: 'a', text: 'гнездо' },
      { id: 'b', text: 'птица' },
      { id: 'c', text: 'ветка' },
      { id: 'd', text: 'лист' },
    ],
  },
  {
    id: 'q5',
    section: 'Понимание текста',
    prompt:
      '«Айжан каждый день читала по десять страниц. Через неделю она закончила книгу». Что можно утверждать на основании текста?',
    options: [
      { id: 'a', text: 'Айжан читала регулярно' },
      { id: 'b', text: 'Книга была о путешествиях' },
      { id: 'c', text: 'Айжан не любила читать' },
      { id: 'd', text: 'Айжан читала только утром' },
    ],
  },
  {
    id: 'q6',
    section: 'Понимание текста',
    prompt: '«Дождь прекратился, и ребята вышли во двор». Как связаны события?',
    options: [
      { id: 'a', text: 'Ребята вышли до дождя' },
      { id: 'b', text: 'Ребята остались дома' },
      { id: 'c', text: 'Сначала закончился дождь, затем ребята вышли' },
      { id: 'd', text: 'События произошли в разные дни' },
    ],
  },
];
// Development-only answer key, never part of the production graph.
export const answerKey: Record<string, string> = {
  q1: 'b',
  q2: 'c',
  q3: 'c',
  q4: 'b',
  q5: 'a',
  q6: 'c',
};
