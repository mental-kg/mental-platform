import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createCheckout,
  orderOptions,
  subscriptionOptions,
  tariffsOptions,
} from '@/entities/subscription';
import { ApiError, errorMessage } from '@/shared/api';
import { openPaymentPage } from './open-payment';

interface CheckoutRequest {
  tariff: string;
  promoCodes: string[];
  /** Где нажата кнопка: там же показывается ошибка. */
  source: 'price' | 'order';
}

export function checkoutError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401)
      return 'Сессия истекла. Войдите снова, чтобы оплатить.';
    if (error.status === 429)
      return 'Слишком много попыток. Подождите минуту и повторите.';
    if (error.code === 'promo_invalid')
      return 'Промокод больше не действует. Введите другой или оплатите без промокода.';
    if (error.code === 'promo_duplicate')
      return 'Промокод указан дважды. Введите его один раз.';
    if (error.code === 'invalid_input')
      return 'Проверьте промокод: в нём есть недопустимые символы.';
    if (error.code === 'order_free')
      return 'Скидка 100%: платить не нужно. Напишите в поддержку, чтобы открыть подписку.';
    if (error.code === 'subscription_plan_unknown')
      return 'Этот тариф больше не действует. Обновите страницу и выберите другой.';
    if (error.code === 'payment_provider_error')
      return 'Платёжный сервис не ответил. Повторите попытку.';
    if (error.code === 'payments_unavailable')
      return 'Онлайн-оплата сейчас отключена. Напишите в поддержку.';
    if (error.kind === 'network' || error.kind === 'timeout')
      return errorMessage(error);
  }
  return 'Не удалось создать платёж. Повторите попытку.';
}

export function useCheckout(onOrder: (orderId: string) => unknown) {
  const client = useQueryClient();
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ tariff, promoCodes }: CheckoutRequest) =>
      createCheckout(tariff, promoCodes, new AbortController().signal),
    // Без сети сразу показываем ошибку, а не откладываем платёж.
    networkMode: 'always',
    onSuccess: (order) => {
      client.setQueryData(orderOptions(order.orderId).queryKey, order);
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.code === 'subscription_plan_unknown')
        void client.invalidateQueries({ queryKey: tariffsOptions().queryKey });
      if (error.code === 'payments_unavailable')
        void client.invalidateQueries({
          queryKey: subscriptionOptions().queryKey,
        });
    },
  });
  function start(input: CheckoutRequest) {
    // isPending обновляется не сразу, двойной клик отсекает ref.
    if (sending.current) return;
    sending.current = true;
    mutation.mutate(input, {
      onSuccess: (order) => {
        // Сначала номер заказа попадает в адрес: так он переживает уход на оплату.
        void Promise.resolve(onOrder(order.orderId)).then(() => {
          if (order.status === 'created' && order.paymentUrl)
            openPaymentPage(order.paymentUrl);
        });
      },
      onSettled: () => {
        sending.current = false;
      },
    });
  }
  return {
    start,
    pending: mutation.isPending,
    error: mutation.error,
    source: mutation.variables?.source,
    reset: mutation.reset,
  };
}

export type Checkout = ReturnType<typeof useCheckout>;
