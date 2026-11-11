import {
  courseBlocksIllustration,
  courseConnectionsIllustration,
  courseBalanceIllustration,
  courseReadingIllustration,
  courseGrammarIllustration,
} from '@/shared/illustrations';

export const courseCategories = [
  { id: 'all', label: 'Все' },
  { id: 'math', label: 'Математика' },
  { id: 'language', label: 'Русский язык' },
  { id: 'logic', label: 'Логика' },
  { id: 'other', label: 'Другие' },
] as const;
export type CourseCategory = (typeof courseCategories)[number]['id'];
export type CourseDirection = {
  id: string;
  title: string;
  description: string;
  category: Exclude<CourseCategory, 'all'>;
  image: string;
};
// Editorial ORT directions. Publication and question counts come from the bank API.
export const courseDirections: CourseDirection[] = [
  {
    id: 'math_choice',
    title: 'Математические задачи',
    description:
      'Числа, уравнения и геометрия. Разбирайте условия и находите подходящий способ решения.',
    category: 'math',
    image: courseBlocksIllustration,
  },
  {
    id: 'verbal',
    title: 'Аналогии и логика',
    description:
      'Связи между словами и понятиями. Учитесь замечать закономерности и дополнять предложения.',
    category: 'logic',
    image: courseConnectionsIllustration,
  },
  {
    id: 'grammar',
    title: 'Практическая грамматика',
    description:
      'Правила русского языка в действии: формы слов, устройство предложений и точность речи.',
    category: 'language',
    image: courseGrammarIllustration,
  },
  {
    id: 'reading',
    title: 'Чтение и понимание',
    description:
      'Главная мысль, аргументы и выводы. Работайте с текстом и находите ответы в прочитанном.',
    category: 'language',
    image: courseReadingIllustration,
  },
  {
    id: 'math_compare',
    title: 'Сравнение величин',
    description:
      'Сравнивайте числа и выражения, оценивайте значения и проверяйте математические связи.',
    category: 'math',
    image: courseBalanceIllustration,
  },
];

export function questionCountLabel(count: number) {
  const lastTwo = count % 100;
  const last = count % 10;
  const noun =
    lastTwo >= 11 && lastTwo <= 14
      ? 'заданий'
      : last === 1
        ? 'задание'
        : last >= 2 && last <= 4
          ? 'задания'
          : 'заданий';
  return `${String(count)} ${noun}`;
}
