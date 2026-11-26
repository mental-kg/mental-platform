import type { LearnUnit } from '@/entities/learning-path';

// Relative luminance at which white small text reaches a 4.5:1 contrast ratio.
const maxLuminanceOnWhite = 1.05 / 4.5 - 0.05;

function linearRgb(hex: string) {
  function channel(start: number) {
    const s = parseInt(hex.slice(start, start + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }
  return [channel(1), channel(3), channel(5)] as const;
}

function luminance([red, green, blue]: ReturnType<typeof linearRgb>) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function whiteTextBackground(hex: string) {
  const rgb = linearRgb(hex);
  const light = luminance(rgb);
  if (light <= maxLuminanceOnWhite) return hex;
  // Equal scaling in linear RGB preserves chromaticity. Round down to keep the
  // contrast at or above the threshold after conversion back to 8-bit sRGB.
  const scale = maxLuminanceOnWhite / light;
  return (
    '#' +
    rgb
      .map((channel) => {
        const linear = channel * scale;
        const srgb =
          linear <= 0.0031308
            ? linear * 12.92
            : 1.055 * linear ** (1 / 2.4) - 0.055;
        return Math.floor(srgb * 255)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
      .toUpperCase()
  );
}

export function pathInk(color: LearnUnit['color']) {
  const ink = '#071E33';
  return {
    background: whiteTextBackground(color.main),
    onWhite:
      [color.main, color.shadow].find(
        (tone) => luminance(linearRgb(tone)) <= maxLuminanceOnWhite,
      ) ?? ink,
  };
}
