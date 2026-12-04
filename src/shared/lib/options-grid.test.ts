import { describe, expect, it } from 'vitest';

import { OPTIONS_GRID_CLASS, optionsGridClass } from './options-grid';

const four = (text: string) => ['А', 'Б', 'В', 'Г'].map(() => ({ text }));

describe('optionsGridClass', () => {
  it('четыре коротких варианта — сетка 2×2', () => {
    expect(optionsGridClass(four('официант — поднос'))).toBe(
      OPTIONS_GRID_CLASS,
    );
  });

  it('длинный вариант — столбиком', () => {
    const options = four('4/3');
    options[2] = {
      text: 'Величина в колонке А больше, чем в колонке Б, всегда',
    };
    expect(optionsGridClass(options)).toBe('');
  });

  it('не четыре варианта — столбиком', () => {
    expect(optionsGridClass(four('1').slice(0, 3))).toBe('');
    expect(optionsGridClass([...four('1'), { text: '5' }])).toBe('');
  });

  it('перенос строки — столбиком', () => {
    const options = four('1');
    options[0] = { text: 'a\nb' };
    expect(optionsGridClass(options)).toBe('');
  });
});
