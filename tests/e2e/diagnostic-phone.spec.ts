import { expect, test } from '../fixtures/diagnostic-test';

test.use({ storageState: { cookies: [], origins: [] } });

test('guest can replace, delete and paste digits in the ORT phone field', async ({
  page,
}) => {
  await page.goto('/ort?variant=short');
  const phone = page.getByRole('textbox', { name: 'Номер телефона' });
  await phone.fill('+996700123456');
  await expect(phone).toHaveValue('+996 (700) 12-34-56');

  // Mobile keyboards emit input events without a keyboard Backspace event.
  await phone.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(10, 10);
    input.setRangeText('', 9, 10, 'end');
    input.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'deleteContentBackward',
      }),
    );
  });
  await expect(phone).toHaveValue('+996 (701) 23-45-6');
  await expect
    .poll(() =>
      phone.evaluate((input: HTMLInputElement) => input.selectionStart),
    )
    .toBe(8);
  await phone.press('8');
  await expect(phone).toHaveValue('+996 (708) 12-34-56');

  await phone.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(13, 13);
  });
  await phone.press('Delete');
  await expect(phone).toHaveValue('+996 (708) 12-45-6');
  await expect
    .poll(() =>
      phone.evaluate((input: HTMLInputElement) => input.selectionStart),
    )
    .toBe(13);

  await phone.fill('0706916165');
  await expect(phone).toHaveValue('+996 (706) 91-61-65');
  await phone.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(6, 9);
  });
  await phone.press('5');
  await expect(phone).toHaveValue('+996 (591) 61-65');
  await phone.fill('');
  await expect(phone).toBeEmpty();
  await phone.press('7');
  await expect(phone).toHaveValue('+996 (7');
});
