import { describe, expect, it } from 'vitest';
import { profileSchema } from './schema';

const profile = {
  full_name: 'Айдана Тестовая',
  phone: '+996700123456',
  region: 'bishkek',
};
describe('exam school names match the server contract', () => {
  it.each([
    '001',
    'Школа-гимназия №57',
    'Лицей «Билим»',
    'Кыргыз-Түрк лицейи',
    'School “Bilim”',
  ])('accepts %s', (school_number) => {
    expect(
      profileSchema.parse({ ...profile, school_number }).school_number,
    ).toBe(school_number);
  });
  it('normalizes spaces before sending and rejects unsupported characters or overlong names', () => {
    expect(
      profileSchema.parse({ ...profile, school_number: '  Лицей  «Билим»  ' })
        .school_number,
    ).toBe('Лицей «Билим»');
    for (const school_number of [
      '',
      '   ',
      '<script>',
      'А'.repeat(121),
      'Школа\n1',
      'School 🏫',
    ]) {
      expect(
        profileSchema.safeParse({ ...profile, school_number }).success,
      ).toBe(false);
    }
  });
});
