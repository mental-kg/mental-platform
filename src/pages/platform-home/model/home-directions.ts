import {
  balanceIllustration,
  calculatorIllustration,
  connectionsIllustration,
  openBookIllustration,
  letterCardsIllustration,
} from '@/shared/illustrations';

// Editorial descriptions of ORT sections, not unpublished courses or account progress.
export const homeDirections = [
  {
    id: 'math_compare',
    title: 'Сравнение величин',
    description: 'Находите связи между числами и выражениями.',
    image: balanceIllustration,
  },
  {
    id: 'reading',
    title: 'Чтение и понимание',
    description: 'Замечайте главное и делайте выводы из текста.',
    image: openBookIllustration,
  },
  {
    id: 'verbal',
    title: 'Аналогии и логика',
    description: 'Находите отношения между словами и понятиями.',
    image: connectionsIllustration,
  },
  {
    id: 'math_choice',
    title: 'Математические задачи',
    description: 'Применяйте формулы и выбирайте способ решения.',
    image: calculatorIllustration,
  },
  {
    id: 'grammar',
    title: 'Практическая грамматика',
    description: 'Разбирайтесь в правилах и устройстве предложений.',
    image: letterCardsIllustration,
  },
] as const;
