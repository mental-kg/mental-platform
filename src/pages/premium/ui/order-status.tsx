import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  formatEndsOn,
  orderOptions,
  subscriptionOptions,
  subscriptionTone,
  type Order,
} from '@/entities/subscription';
import { ApiError, errorMessage } from '@/shared/api';
import { pluralRu } from '@/shared/lib/plural-ru';
import { track } from '@/shared/lib/analytics';
import { Button } from '@/shared/ui';
import { isPhone } from '../model/open-payment';
import { pollingTimeLeft, pollInterval } from '../model/order-polling';
import { checkoutError, type Checkout } from '../model/use-checkout';
import { money } from './money';
import { PaymentError, SignInAgain } from './payment-error';
import { SupportLink } from './support-link';

const titles = {
  created: 'Проверяем оплату',
  paid: 'Оплата прошла',
  expired: 'Время на оплату вышло',
  canceled: 'Не удалось создать платёж',
};

function statusError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401)
      return 'Сессия истекла. Войдите снова, чтобы проверить оплату.';
    if (error.status === 404 || error.status === 422)
      return 'Заказ не найден. Проверьте, что вы вошли в тот же аккаунт. Если деньги списались, напишите в поддержку.';
    if (error.status === 429) return 'Слишком много запросов. Проверим позже.';
  }
  return errorMessage(error);
}

function PayLink({ url }: { url: string }) {
  const phone = isPhone();
  return (
    <>
      <p>
        {phone
          ? 'Оплатите в банковском приложении и вернитесь на эту страницу.'
          : 'Отсканируйте QR на странице оплаты банковским приложением. Если страница не открылась, нажмите кнопку.'}
      </p>
      <Button asChild>
        <a
          href={url}
          {...(phone ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
          onClick={() => {
            track('pay_click', { placement: 'payment' });
          }}
        >
          Перейти к оплате
        </a>
      </Button>
    </>
  );
}

function Pending({ order }: { order: Order }) {
  const minutes = Math.max(
    1,
    Math.ceil(
      (Date.parse(order.expiresAt) - Date.parse(order.serverNow)) / 60_000,
    ),
  );
  return (
    <>
      {order.paymentUrl ? (
        <PayLink url={order.paymentUrl} />
      ) : (
        <p>
          Ссылка на оплату ещё не готова. Если она не появится, напишите в
          поддержку.
        </p>
      )}
      <p className="premium-note">
        На оплату осталось около {minutes}{' '}
        {pluralRu(minutes, ['минуты', 'минут', 'минут'])}. Статус обновится сам.
      </p>
    </>
  );
}

export function OrderStatus({
  orderId,
  checkout,
}: {
  orderId: string;
  checkout: Checkout;
}) {
  const client = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);
  const query = useQuery({
    ...orderOptions(orderId),
    refetchInterval: (current) =>
      timedOut ? false : pollInterval(current.state.data, current.state.error),
    // Исходная вкладка ждёт оплату, пока ученик на странице Finik.
    refetchIntervalInBackground: true,
  });
  const subscription = useQuery(subscriptionOptions()).data;
  const order = query.data;
  const paid = order?.status === 'paid';
  const left = order ? pollingTimeLeft(order) : undefined;
  const stopped = !paid && (timedOut || (left !== undefined && left <= 0));
  const panel = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    panel.current?.focus();
  }, []);
  // Таймер нужен, если ответы перестали приходить.
  useEffect(() => {
    if (left === undefined || left <= 0) return;
    const timer = setTimeout(() => {
      setTimedOut(true);
    }, left);
    return () => {
      clearTimeout(timer);
    };
  }, [left, order?.serverNow]);
  useEffect(() => {
    if (paid)
      void client.invalidateQueries({
        queryKey: subscriptionOptions().queryKey,
      });
  }, [client, paid]);

  const failed = order?.status === 'expired' || order?.status === 'canceled';
  const unauthorized =
    query.error instanceof ApiError && query.error.status === 401;
  return (
    <section
      ref={panel}
      tabIndex={-1}
      className="premium-panel premium-order"
      aria-labelledby={titleId}
    >
      <h2 id={titleId}>{titles[order?.status ?? 'created']}</h2>
      {order && (
        <p className="premium-price__amount">
          {order.tariffTitle}:{' '}
          {order.baseAmountKgs !== order.amountKgs && (
            <del>{money(order.baseAmountKgs)}</del>
          )}{' '}
          <strong>{money(order.amountKgs)}</strong>
        </p>
      )}
      {query.isError && !paid && <p role="alert">{statusError(query.error)}</p>}
      {unauthorized && !paid && <SignInAgain />}
      {paid && (
        <>
          <p role="status">
            {subscription && subscriptionTone(subscription) === 'premium'
              ? 'Подписка открыта ' +
                formatEndsOn(subscription.periodEndsOn) +
                '.'
              : 'Открываем доступ по подписке.'}
          </p>
          <Button asChild>
            <Link to="/">К занятиям</Link>
          </Button>
        </>
      )}
      {order?.status === 'created' && !stopped && <Pending order={order} />}
      {order?.status === 'expired' && !stopped && (
        <p role="status">
          Если вы уже оплатили, не платите повторно: мы ещё проверяем оплату.
        </p>
      )}
      {order?.status === 'canceled' && (
        <p>Деньги не списывались. Оформите заказ заново.</p>
      )}
      {stopped && order?.status !== 'canceled' && (
        <>
          <p role="status">
            Если деньги списались, доступ откроется автоматически; напишите в
            поддержку.
          </p>
          <Button
            variant="outline"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Проверить ещё раз
          </Button>
        </>
      )}
      {failed && (
        <Button
          loading={checkout.pending}
          onClick={() => {
            track('pay_click', { placement: 'payment', plan: order.tariff });
            checkout.start({
              tariff: order.tariff,
              promoCodes: order.promoCodes,
              source: 'order',
            });
          }}
        >
          Оформить заново
        </Button>
      )}
      {checkout.error && checkout.source === 'order' && (
        <PaymentError
          error={checkout.error}
          message={checkoutError(checkout.error)}
        />
      )}
      {!paid && <SupportLink />}
    </section>
  );
}
