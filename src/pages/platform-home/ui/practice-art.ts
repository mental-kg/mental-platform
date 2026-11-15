import type { PracticeSet } from '../model/practice/schema';
import math from './assets/practice/math.svg';
import logic from './assets/practice/analogies.svg';
import reading from './assets/practice/reading.svg';
import grammar from './assets/practice/grammar.svg';
import physics from './assets/practice/physics.svg';
import chemistry from './assets/practice/chemistry.svg';
import biology from './assets/practice/biology.svg';

export function practiceArt(set: PracticeSet) {
  const identity = `${set.subjectId} ${set.id} ${set.title}`.toLowerCase();
  if (/геометр|geometry/.test(identity))
    return {
      src: math,
      description: 'Исследуйте фигуры и находите неизвестные углы',
    };
  if (/физик|physics/.test(identity))
    return {
      src: physics,
      description: 'Разбирайтесь в законах и физических явлениях',
    };
  if (/хими|chemistry/.test(identity))
    return {
      src: chemistry,
      description: 'Закрепляйте знания о веществах и реакциях',
    };
  if (/биолог|biology/.test(identity))
    return {
      src: biology,
      description: 'Изучайте живой мир и его закономерности',
    };
  if (/аналог|analog|logic/.test(identity))
    return { src: logic, description: 'Находите связи и тренируйте логику' };
  if (/граммат|grammar|language|russian/.test(identity))
    return {
      src: grammar,
      description: 'Применяйте правила и замечайте детали',
    };
  if (/чтени|текста|reading/.test(identity))
    return {
      src: reading,
      description: 'Находите главную мысль и понимайте прочитанное',
    };
  if (/математ|math/.test(identity))
    return { src: math, description: 'Тренируйте вычисления и решение задач' };
  return {
    src: logic,
    description: 'Закрепляйте знания в короткой тренировке',
  };
}
