export const phonePrefix = '+996 (';

export function localPhoneDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  const withoutCountry = digits.startsWith('996') ? digits.slice(3) : digits;
  return (
    withoutCountry.startsWith('0') ? withoutCountry.slice(1) : withoutCountry
  ).slice(0, 9);
}

export function formatKyrgyzPhone(digits: string): string {
  const area = digits.slice(0, 3);
  const first = digits.slice(3, 5);
  const second = digits.slice(5, 7);
  const third = digits.slice(7, 9);
  return `${phonePrefix}${area}${digits.length >= 3 ? ')' : ''}${first ? ` ${first}` : ''}${second ? `-${second}` : ''}${third ? `-${third}` : ''}`;
}

export function phoneCaretPosition(value: string, count: number): number {
  if (count === 0) return phonePrefix.length;
  let seen = 0;
  for (let index = phonePrefix.length; index < value.length; index += 1) {
    if (/\d/.test(value[index] ?? '')) seen += 1;
    if (seen === count) return index + 1;
  }
  return value.length;
}

export function normalizeKyrgyzPhone(value: string): string | null {
  if (!/^\+?[\d\s()-]+$/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('996')) return `+${digits}`;
  if (digits.length === 10 && digits.startsWith('0'))
    return `+996${digits.slice(1)}`;
  return null;
}
