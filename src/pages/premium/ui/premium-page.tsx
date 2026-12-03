import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ChartNoAxesCombined,
  ClipboardList,
  Target,
} from 'lucide-react';
import {
  formatEndsOn,
  quotePromo,
  subscriptionOptions,
  subscriptionTone,
  planTitle,
  tariffsOptions,
  type Subscription,
  type Tariff,
} from '@/entities/subscription';
import { ApiError } from '@/shared/api';
import { env } from '@/shared/config';
import { pluralRu } from '@/shared/lib/plural-ru';
import { track } from '@/shared/lib/analytics';
import {
  Button,
  ErrorState,
  LoadingState,
  Miki,
  Radio,
  TextField,
} from '@/shared/ui';
import {
  checkoutError,
  useCheckout,
  type Checkout,
} from '../model/use-checkout';
import { formatNumber, money } from './money';
import { OrderStatus } from './order-status';
import { PaymentError } from './payment-error';
import { SupportLink } from './support-link';
import './premium.css';

const benefits = [
  { Icon: ClipboardList, text: 'Персональный план подготовки к ОРТ' },
  { Icon: Target, text: 'Практика по всем разделам с разборами' },
  { Icon: BookOpen, text: 'Курсы и уроки' },
  { Icon: ChartNoAxesCombined, text: 'История пробников и сравнение с целью' },
];

const duration = (days: number) =>
  String(days) + ' ' + pluralRu(days, ['день', 'дня', 'дней']);

function promoError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429)
      return 'Слишком много попыток. Попробуйте чуть позже.';
    if (error.status === 422)
      return 'Промокод недействителен. Проверьте код или введите другой.';
  }
  return 'Не удалось применить промокод. Повторите попытку.';
}

function Price({
  tariff,
  available,
  renew,
  promoEnabled,
  checkout,
}: {
  tariff: Tariff;
  available: boolean;
  renew: boolean;
  promoEnabled: boolean;
  checkout: Checkout;
}) {
  const [expanded, setExpanded] = useState(false);
  const [code, setCode] = useState('');
  const promoId = useId();
  const quote = useMutation({
    mutationFn: (value: string) =>
      quotePromo(tariff.price_kgs, value, new AbortController().signal),
    onSuccess: () => {
      track('promo_apply');
    },
  });
  const price = quote.data?.final_price ?? tariff.price_kgs;
  // Отправляется только код, который сервер принял кнопкой «Применить».
  const promoCodes = quote.data ? [quote.variables] : [];
  function resetCheckout() {
    if (!checkout.pending && checkout.error) checkout.reset();
  }
  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() && !quote.isPending) quote.mutate(code.trim());
  }

  return (
    <div className="premium-price">
      <h3>{tariff.title}</h3>
      <p className="premium-price__amount">
        {quote.data && <del>{money(tariff.price_kgs)}</del>}{' '}
        <strong>{money(price)}</strong>
      </p>
      <p>Доступ на {duration(tariff.duration_days)}</p>
      {promoEnabled && (
        <button
          type="button"
          className="text-link premium-promo-toggle"
          aria-expanded={expanded}
          aria-controls={promoId}
          onClick={() => {
            setExpanded(!expanded);
          }}
        >
          Есть промокод?
        </button>
      )}
      {promoEnabled && expanded && (
        <form id={promoId} className="premium-promo" onSubmit={apply}>
          <TextField
            label="Промокод"
            value={code}
            maxLength={64}
            disabled={quote.isPending || checkout.pending}
            autoComplete="off"
            onChange={(event) => {
              setCode(event.target.value);
              if (quote.isError || quote.data) quote.reset();
              resetCheckout();
            }}
          />
          <Button
            variant="outline"
            type="submit"
            disabled={!code.trim() || checkout.pending}
            loading={quote.isPending}
          >
            Применить
          </Button>
          {quote.isError && <p role="alert">{promoError(quote.error)}</p>}
          {quote.data && (
            <p role="status">
              {quote.data.applied_pct > 0
                ? 'Скидка по этому коду — ' +
                  formatNumber(quote.data.applied_pct) +
                  '%'
                : 'Этот код сейчас не даёт скидку'}
            </p>
          )}
        </form>
      )}
      <Button
        disabled={!available || quote.isPending}
        loading={checkout.pending}
        onClick={() => {
          track('pay_click', { placement: 'payment', plan: tariff.code });
          checkout.start({
            tariff: tariff.code,
            promoCodes,
            source: 'price',
          });
        }}
      >
        {renew ? 'Продлить за ' : 'Оплатить '}
        {money(price)}
      </Button>
      {checkout.error && checkout.source === 'price' && (
        <PaymentError
          error={checkout.error}
          message={checkoutError(checkout.error)}
        />
      )}
      {available && (
        <p className="premium-note">
          Оплата на странице Finik: по QR в банковском приложении.
          Автоматических списаний нет.
        </p>
      )}
      <p>
        <a href={env.privacyUrl}>Политика конфиденциальности</a>
        {' · '}
        <a href={env.termsUrl}>Пользовательское соглашение</a>
      </p>
      {!available && (
        <p>
          Онлайн-оплата картой скоро появится.
          {env.supportUrl && ' Оформить подписку можно через поддержку.'}
        </p>
      )}
      <SupportLink />
      <p className="premium-note">
        Срок подписки можно проверить в настройках.
      </p>
    </div>
  );
}

function TariffPicker({
  tariffs,
  subscription,
  promoEnabled,
  checkout,
}: {
  tariffs: Tariff[];
  subscription: Subscription;
  promoEnabled: boolean;
  checkout: Checkout;
}) {
  const [selection, setSelection] = useState('');
  const chosen =
    tariffs.find((item) => item.code === selection) ??
    tariffs.find((item) => item.code === subscription.plan) ??
    tariffs.find((item) => item.duration_days === 30) ??
    tariffs[0];
  const active = subscriptionTone(subscription) === 'premium';
  const action = subscription.actions.find(
    (item) => item.code === (active ? 'renew' : 'subscribe'),
  );
  if (!chosen)
    return (
      <>
        <p>Тарифы скоро появятся.</p>
        <SupportLink />
      </>
    );
  return (
    <>
      {tariffs.length > 1 && (
        <fieldset className="premium-tariffs">
          <legend>Выберите тариф</legend>
          {tariffs.map((tariff) => (
            <label key={tariff.code} className="premium-tariff">
              <Radio
                name="tariff"
                checked={chosen.code === tariff.code}
                disabled={checkout.pending}
                onChange={() => {
                  setSelection(tariff.code);
                  checkout.reset();
                }}
              />
              {tariff.title} · {money(tariff.price_kgs)} ·{' '}
              {duration(tariff.duration_days)}
            </label>
          ))}
        </fieldset>
      )}
      <Price
        key={
          chosen.code +
          ':' +
          String(chosen.version) +
          ':' +
          String(promoEnabled)
        }
        tariff={chosen}
        promoEnabled={promoEnabled}
        renew={active}
        available={action?.available ?? false}
        checkout={checkout}
      />
    </>
  );
}

const headings = {
  trial: 'Продолжайте подготовку без перерыва',
  'trial-ending': 'Продолжайте подготовку без перерыва',
  expired: 'Пробный период закончился',
  none: 'Готовьтесь к ОРТ с подпиской',
  premium: 'Подписка активна',
};

export function PremiumPage({
  orderId,
  onOrder,
}: {
  /** Заказ из адреса `/premium?order=<id>`. */
  orderId?: string | undefined;
  onOrder: (orderId: string) => unknown;
}) {
  const checkout = useCheckout(onOrder);
  const subscription = useQuery(subscriptionOptions());
  const tariffs = useQuery(tariffsOptions());
  const tracked = useRef(false);
  const data = subscription.data;
  useEffect(() => {
    if (!data || tracked.current) return;
    tracked.current = true;
    track('paywall_view', {
      reason:
        data.isActive && data.isTrial
          ? 'trial'
          : data.status === 'expired'
            ? 'expired'
            : 'locked',
      placement: 'premium',
    });
  }, [data]);
  if (subscription.isPending)
    return <LoadingState text="Проверяем подписку…" />;
  if (!data)
    return (
      <ErrorState
        title="Не удалось проверить подписку"
        error={subscription.error}
        onRetry={() => void subscription.refetch()}
      />
    );
  const tone = subscriptionTone(data);
  // Пока тариф не куплен, говорим просто «подписка».
  const paidTitle = tone === 'premium' ? planTitle(data.plan) : 'Подписка';
  const renew = data.actions.some(
    (action) => action.code === 'renew' && action.available,
  );
  return (
    <div className="premium-page">
      <header className="premium-hero">
        <Miki state="cheer" size={148} label="" />
        <div>
          <h1>
            {data.status === 'canceled' || (tone === 'expired' && !data.isTrial)
              ? 'Подписка не активна'
              : tone === 'premium' && paidTitle !== 'Подписка'
                ? 'У вас ' + paidTitle
                : headings[tone]}
          </h1>
          <p>Ваш план, прогресс и сохранённое остаются на месте.</p>
          {(tone !== 'premium' || renew) && (
            <a className="text-link premium-price-jump" href="#premium-pricing">
              Посмотреть тарифы
            </a>
          )}
        </div>
      </header>
      {orderId && (
        <OrderStatus key={orderId} orderId={orderId} checkout={checkout} />
      )}
      <div className="premium-layout">
        <section className="premium-panel" aria-labelledby="premium-benefits">
          <h2 id="premium-benefits">
            Что даёт {paidTitle === 'Подписка' ? 'подписка' : paidTitle}
          </h2>
          <ul className="premium-benefits">
            {benefits.map(({ Icon, text }) => (
              <li key={text}>
                <Icon size={20} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          <table className="premium-comparison">
            <thead>
              <tr>
                <th scope="col">Возможности</th>
                <th scope="col">
                  Бесплатно
                  {tone !== 'premium' && !data.isActive && (
                    <small>Ваш план</small>
                  )}
                </th>
                <th scope="col">
                  {paidTitle}
                  {data.isActive && <small>Ваш план</small>}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Пробники ОРТ и балл по разделам</th>
                <td>Да</td>
                <td>Да</td>
              </tr>
              <tr>
                <th scope="row">План, курсы и практика</th>
                <td>—</td>
                <td>Да</td>
              </tr>
              <tr>
                <th scope="row">Цели и сохранённые задания</th>
                <td>—</td>
                <td>Да</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section className="premium-panel" aria-labelledby="premium-pricing">
          <h2 id="premium-pricing">
            {tone === 'premium' ? 'Текущий тариф' : 'Тарифы'}
          </h2>
          {tone === 'premium' && (
            <p>
              {paidTitle} {formatEndsOn(data.periodEndsOn)}
            </p>
          )}
          {(tone !== 'premium' || renew) &&
            (tariffs.isPending ? (
              <LoadingState text="Загружаем тарифы…" />
            ) : tariffs.isError && !tariffs.data ? (
              <ErrorState
                title="Не удалось загрузить тарифы"
                error={tariffs.error}
                onRetry={() => void tariffs.refetch()}
              />
            ) : (
              <TariffPicker
                tariffs={tariffs.data.items}
                promoEnabled={tariffs.data.promo_enabled}
                subscription={data}
                checkout={checkout}
              />
            ))}
        </section>
      </div>
    </div>
  );
}
