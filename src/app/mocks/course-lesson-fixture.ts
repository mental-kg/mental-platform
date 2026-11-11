import type { LessonSnapshot } from '@/entities/course-lesson';

export const lessonTheories: LessonSnapshot['theories'] = [
  {
    title: 'Целое можно разделить',
    body: 'Доля показывает, сколько равных частей мы взяли. Если разделить целое на четыре части и взять одну, получится четверть.',
    formula: '1 из 4 частей = ¼ = 25%',
    art: 'quarters',
  },
  {
    title: 'Процент — одна сотая',
    body: 'Представьте целое как 100 равных частей. Один процент — одна такая часть. Чтобы найти процент от числа, разделите число на 100 и умножьте на нужное количество процентов.',
    formula: '20% от 150 = 150 ÷ 100 × 20 = 30',
    art: 'hundred',
  },
  {
    title: 'Скидка уменьшает цену',
    body: 'Сначала найдите размер скидки, затем вычтите его из цены. При скидке 25% вы платите оставшиеся 75% стоимости.',
    formula: '800 − 800 × 0,25 = 600 сом',
    art: 'discount',
  },
];
type Question = NonNullable<LessonSnapshot['question']>;
export const lessonQuestions: Question[] = [
  {
    id: 'fraction-quarter',
    prompt: 'Какая часть фигуры закрашена?',
    art: 'quarters',
    theoryIndex: 0,
    options: [
      { id: 'a', text: '10%' },
      { id: 'b', text: '25%' },
      { id: 'c', text: '50%' },
      { id: 'd', text: '75%' },
    ],
  },
  {
    id: 'fraction-half',
    prompt: 'Выберите рисунок, на котором закрашено 50%',
    theoryIndex: 0,
    options: [
      { id: 'a', text: 'Первая фигура', art: 'half' },
      { id: 'b', text: 'Вторая фигура', art: 'three-quarters' },
    ],
  },
  {
    id: 'percent-number',
    prompt:
      'В группе 150 учеников. 20% выбрали математику. Сколько это учеников?',
    art: 'hundred',
    theoryIndex: 1,
    options: [
      { id: 'a', text: '20 учеников' },
      { id: 'b', text: '25 учеников' },
      { id: 'c', text: '30 учеников' },
      { id: 'd', text: '50 учеников' },
    ],
  },
  {
    id: 'percent-discount',
    prompt: 'Рюкзак стоит 800 сом. Скидка — 25%. Сколько нужно заплатить?',
    art: 'discount',
    theoryIndex: 2,
    options: [
      { id: 'a', text: '200 сом' },
      { id: 'b', text: '600 сом' },
      { id: 'c', text: '775 сом' },
      { id: 'd', text: '750 сом' },
    ],
  },
  {
    id: 'fraction-three-quarters',
    prompt: 'Какой рисунок показывает ¾ целого?',
    theoryIndex: 0,
    options: [
      { id: 'a', text: 'Первая фигура', art: 'quarters' },
      { id: 'b', text: 'Вторая фигура', art: 'three-quarters' },
    ],
  },
];
export const lessonKeys: Record<
  string,
  { optionId: string; explanation: string }
> = {
  'fraction-quarter': {
    optionId: 'b',
    explanation: 'Закрашена 1 из 4 равных частей. 100% ÷ 4 = 25%.',
  },
  'fraction-half': {
    optionId: 'a',
    explanation:
      'Половина — это 2 из 4 равных частей: 2 ÷ 4 × 100% = 50%. На второй фигуре закрашены 3 части, то есть 75%.',
  },
  'percent-number': {
    optionId: 'c',
    explanation: '1% от 150 — это 1,5. Умножаем на 20: 1,5 × 20 = 30 учеников.',
  },
  'percent-discount': {
    optionId: 'b',
    explanation:
      'Скидка: 800 × 25 ÷ 100 = 200 сом. Новая цена: 800 − 200 = 600 сом. Размер скидки и цена после скидки — разные числа.',
  },
  'fraction-three-quarters': {
    optionId: 'b',
    explanation:
      'В дроби ¾ знаменатель 4 показывает число равных частей, а числитель 3 — сколько из них взяли. Закрашены три четверти, или 75%.',
  },
};
