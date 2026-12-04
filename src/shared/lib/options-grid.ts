/**
 * Варианты ответа сеткой 2×2, как в бланке ОРТ: «А Б» сверху, «В Г» снизу.
 * Длинные варианты (ответы к текстам, фразы) остаются столбиком — в две
 * колонки на телефоне они не помещаются.
 */
export const OPTIONS_GRID_CLASS = 'options-grid-2x2';
export const OPTIONS_GRID_MAX_CHARS = 32;

export function optionsGridClass(
  options: ReadonlyArray<{ text?: string | null }>,
): string {
  if (options.length !== 4) return '';
  const short = options.every((option) => {
    const text = option.text ?? '';
    return !text.includes('\n') && text.length <= OPTIONS_GRID_MAX_CHARS;
  });
  return short ? OPTIONS_GRID_CLASS : '';
}
