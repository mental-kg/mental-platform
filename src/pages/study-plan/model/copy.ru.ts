export const firstLessonCopy = {
  startHere: 'НАЧНИ ЗДЕСЬ',
  dismiss: 'Закрыть подсказку первого урока',
  greeting: (name: string | null | undefined) => {
    const firstName = name?.trim().split(/\s+/)[0];
    return firstName
      ? `Твой первый урок, ${firstName}! Жми сюда`
      : 'Твой первый урок! Жми сюда';
  },
};
