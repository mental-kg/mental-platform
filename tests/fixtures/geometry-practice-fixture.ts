import type { PracticeAttempt } from '../../src/pages/platform-home/model/practice/schema';

type Question = PracticeAttempt['questions'][number];
type Review = NonNullable<Question['review']>;
const base = { columnA: null, columnB: null, review: null };
export const geometryDemoSetId = 'geometry-demo';
export const geometryDemoQuestions: Question[] = [
  {
    ...base,
    id: 'demo-triangle',
    position: 1,
    topic: 'Углы треугольника',
    stem: 'В треугольнике ABC угол A равен $50^\\circ$, угол B — прямой. Найдите угол C.',
    prompt: 'Найдите угол C.',
    options: [
      { id: 'А', text: '$40^\\circ$' },
      { id: 'Б', text: '$50^\\circ$' },
      { id: 'В', text: '$90^\\circ$' },
    ],
    figure: {
      points: { A: [0, 0], B: [6, 0], C: [6, 7.15] },
      segments: [
        { from: 'A', to: 'B' },
        { from: 'B', to: 'C' },
        { from: 'C', to: 'A' },
      ],
      angles: [
        { id: 'angleA', at: 'A', from: 'B', to: 'C', label: '$50^\\circ$' },
        { id: 'angleB', at: 'B', from: 'A', to: 'C', right: true },
        { id: 'angleC', at: 'C', from: 'A', to: 'B', label: '?' },
      ],
      notToScale: true,
    },
  },
  {
    ...base,
    id: 'demo-inscribed',
    position: 2,
    topic: 'Вписанный угол',
    stem: 'Центральный угол AOB равен $100^\\circ$. Найдите вписанный угол ACB, опирающийся на ту же дугу.',
    prompt: 'Найдите вписанный угол.',
    options: [
      { id: 'А', text: '$50^\\circ$' },
      { id: 'Б', text: '$100^\\circ$' },
      { id: 'В', text: '$200^\\circ$' },
    ],
    figure: {
      points: { O: [0, 0], A: [3, 0], B: [-0.521, 2.954], C: [-3, 0] },
      circles: [{ center: 'O', r: 3 }],
      segments: [
        { from: 'C', to: 'A' },
        { from: 'C', to: 'B' },
      ],
      angles: [{ id: 'angleC', at: 'C', from: 'A', to: 'B', label: '?' }],
      notToScale: true,
    },
  },
  {
    ...base,
    id: 'demo-parabola',
    position: 3,
    topic: 'График функции',
    stem: 'Подвигайте точку на параболе $y=x^2$. При каких значениях x получается $y=4$?',
    prompt: 'Найдите значения x.',
    options: [
      { id: 'А', text: '−2 и 2' },
      { id: 'Б', text: '−4 и 4' },
      { id: 'В', text: 'Только 2' },
    ],
    graph: {
      x: [-3, 3],
      y: [-1, 6],
      functions: [
        { fn: 'x^2', color: 'accent' },
        { fn: '4', color: 'muted' },
      ],
      points: [{ id: 'P', at: [1, 1], movable: true, onFunction: 0 }],
      showReadout: true,
    },
  },
];
export function geometryDemoReview(
  question: Question,
  optionId: Review['selectedOptionId'],
): Review {
  const common: Review = {
    selectedOptionId: optionId,
    correct: optionId === 'А',
    correctOptionId: 'А',
    correctText: question.options[0]?.text ?? '',
    explanationKind: 'solution',
    mistake: null,
    solution: '',
    explanation: '',
  };
  if (question.id === 'demo-triangle')
    return {
      ...common,
      explanation:
        'Сумма углов треугольника равна 180°. Вычтем два известных угла.',
      steps: [
        {
          text: 'Рассмотрим треугольник [[A]], [[B]], [[C]].',
          figure: { show: ['seg-AB', 'seg-BC', 'seg-CA'] },
        },
        {
          text: '[[угол B]] — прямой, то есть $90^\\circ$.',
          figure: { show: ['angleB'], highlight: ['angleB'] },
        },
        {
          text: 'Сумма углов треугольника равна $180^\\circ$. [[угол A]] равен $50^\\circ$, [[угол B]] — $90^\\circ$.',
          figure: { show: ['angleA'], highlight: ['angleA', 'angleB'] },
        },
        {
          text: 'Вычитаем известные углы: $180^\\circ-50^\\circ-90^\\circ=40^\\circ$. Значит, [[угол C]] равен $40^\\circ$.',
          figure: {
            show: ['angleC'],
            highlight: ['angleC'],
            dim: ['angleA', 'angleB'],
            labels: { angleC: '$40^\\circ$' },
          },
        },
      ],
    };
  if (question.id === 'demo-inscribed')
    return {
      ...common,
      explanation:
        'Вписанный угол равен половине центрального угла, опирающегося на ту же дугу.',
      figure: {
        ...question.figure,
        points: question.figure?.points ?? {},
        segments: [
          ...(question.figure?.segments ?? []),
          { from: 'O', to: 'A', dashed: true },
          { from: 'O', to: 'B', dashed: true },
        ],
        angles: [
          ...(question.figure?.angles ?? []),
          { id: 'arc-AB', at: 'O', from: 'A', to: 'B', label: '$100^\\circ$' },
        ],
      },
      steps: [
        {
          text: 'Проведём радиусы [[OA]] и [[OB]].',
          figure: { show: ['seg-OA', 'seg-OB'] },
        },
        {
          text: 'Центральный [[угол AOB]] и вписанный [[угол C]] опираются на одну дугу AB.',
          figure: { show: ['arc-AB'], highlight: ['arc-AB', 'angleC'] },
        },
        {
          text: 'Вписанный угол вдвое меньше: $100^\\circ / 2 = 50^\\circ$.',
          figure: {
            labels: { angleC: '$50^\\circ$' },
            highlight: ['angleC'],
            dim: ['arc-AB'],
          },
        },
      ],
    };
  return {
    ...common,
    explanation: 'Прямая y = 4 пересекает параболу в двух точках.',
    steps: [
      { text: 'Перемещайте [[P]] до высоты $y=4$: справа получаем $x=2$.' },
      {
        text: 'Слева есть вторая точка: $x=-2$. Оба числа при возведении в квадрат дают 4.',
      },
    ],
  };
}
