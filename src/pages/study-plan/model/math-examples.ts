/** Editorial help content keyed to the supported task/question, independent of answer checking. */
export interface PlanMathExample {
  introduction: string;
  groups: { groups: number; selected: number; perGroup: number; label: string };
  steps: { text: string; formula: string }[];
}
const fraction: PlanMathExample = {
  introduction: 'Найдём 2/3 от 18.',
  groups: {
    groups: 3,
    selected: 2,
    perGroup: 6,
    label: '18 — это 3 равные группы по 6. Берём 2 группы.',
  },
  steps: [
    {
      text: 'Разделим число на знаменатель.',
      formula: String.raw`18 \div 3 = 6`,
    },
    {
      text: 'Умножим результат на числитель.',
      formula: String.raw`6 \times 2 = 12`,
    },
  ],
};
const examples: Record<string, Record<string, PlanMathExample>> = {
  'plan-fraction-practice': { quarter: fraction, thirds: fraction },
  'plan-percent-check': {
    discount: {
      introduction: 'Тетрадь стоит 150 сомов. Найдём цену со скидкой 20%.',
      groups: {
        groups: 5,
        selected: 1,
        perGroup: 6,
        label:
          '5 равных групп: выделена 1/5 цены — скидка 20%. Каждая точка обозначает 5 сомов.',
      },
      steps: [
        {
          text: 'Найдём сумму скидки.',
          formula: String.raw`150 \times \frac{20}{100} = 30`,
        },
        { text: 'Вычтем скидку из цены.', formula: '150 - 30 = 120' },
      ],
    },
    percent: {
      introduction: 'Из 20 страниц прочитаны 8. Найдём процент прочитанного.',
      groups: {
        groups: 5,
        selected: 2,
        perGroup: 4,
        label: '20 страниц в 5 равных группах. Выделены 8 прочитанных страниц.',
      },
      steps: [
        {
          text: 'Разделим часть на целое.',
          formula: String.raw`\frac{8}{20} = 0{,}4`,
        },
        {
          text: 'Переведём долю в проценты.',
          formula: String.raw`0{,}4 \times 100\% = 40\%`,
        },
      ],
    },
  },
};
export function getMathExample(taskId: string, questionId: string) {
  const task = Object.hasOwn(examples, taskId) ? examples[taskId] : undefined;
  return task && Object.hasOwn(task, questionId) ? task[questionId] : undefined;
}
