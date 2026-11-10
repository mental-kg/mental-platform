import { expect, test } from '@playwright/test';

test('phone mask formats a pasted number and edits inside it', async ({
  page,
}) => {
  await page.goto('/login');
  const phone = page.getByRole('textbox', { name: 'Номер телефона' });

  await phone.fill('+996700123456');
  await expect(phone).toHaveValue('+996 (700) 12-34-56');

  await phone.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(10, 10);
  });
  await phone.press('Backspace');
  await expect(phone).toHaveValue('+996 (701) 23-45-6');

  await phone.fill('0706916165');
  await expect(phone).toHaveValue('+996 (706) 91-61-65');
  await phone.fill('');
  await phone.press('Tab');
  await expect(phone).toBeEmpty();
});
