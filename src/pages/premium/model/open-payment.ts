/** На телефоне платят в банковском приложении, на компьютере сканируют QR. */
export function isPhone() {
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches)
  );
}

/**
 * Новая вкладка после ответа сервера может быть заблокирована браузером,
 * поэтому рядом всегда остаётся обычная ссылка на оплату.
 */
export function openPaymentPage(url: string) {
  if (isPhone()) window.location.assign(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}
