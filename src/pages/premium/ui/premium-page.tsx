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
import './premium.css';

const benefits = [
  { Icon: ClipboardList, text: 'Персональный план подготовки к ОРТ' },
  { Icon: Target, text: 'Практика по всем разделам с разборами' },
  { Icon: BookOpen, text: 'Курсы и уроки' },
  { Icon: ChartNoAxesCombined, text: 'История пробников и сравнение с целью' },
];

const numberFormat = new Intl.NumberFormat('ru-KG', {
  maximumFractionDigits: 2,
});
const money = (value: number) => numberFormat.format(value) + ' сом';
const duration = (days: number) =>
  String(days) + ' ' + pluralRu(days, ['день', 'дня', 'дней']);

function SupportLink() {
  return env.supportUrl ? (
    <Button variant="outline" asChild>
      <a
        href={env.supportUrl}
        onClick={() => {
          track('pay_click', { placement: 'support' });
        }}
      >
        Написать в поддержку
      </a>
    </Button>
  ) : null;
}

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
}: {
  tariff: Tariff;
  available: boolean;
  renew: boolean;
  promoEnabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [code, setCode] = useState('');
  const [paymentHint, setPaymentHint] = useState(false);
  const promoId = useId();
  const quote = useMutation({
    mutationFn: (value: string) =>
      quotePromo(tariff.price_kgs, value, new AbortController().signal),
    onSuccess: () => {
      track('promo_apply');
    },
  });
  const price = quote.data?.final_price ?? tariff.price_kgs;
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
            disabled={quote.isPending}
            autoComplete="off"
            onChange={(event) => {
              setCode(event.target.value);
              if (quote.isError || quote.data) quote.reset();
            }}
          />
          <Button
            variant="outline"
            type="submit"
            disabled={!code.trim()}
            loading={quote.isPending}
          >
            Применить
          </Button>
          {quote.isError && <p role="alert">{promoError(quote.error)}</p>}
          {quote.data && (
            <p role="status">
              {quote.data.applied_pct > 0
                ? 'Скидка по этому коду — ' +
                  numberFormat.format(quote.data.applied_pct) +
                  '%'
                : 'Этот код сейчас не даёт скидку'}
            </p>
          )}
        </form>
      )}
      <Button
        disabled={!available}
        onClick={() => {
          track('pay_click', { placement: 'payment', plan: tariff.code });
          setPaymentHint(true);
        }}
      >
        {renew ? 'Продлить за ' : 'Оплатить '}
        {money(price)}
      </Button>
      <p>
        <a href={env.privacyUrl}>Политика конфиденциальности</a>
        {' · '}
        <a href={env.termsUrl}>Пользовательское соглашение</a>
      </p>
      {(!available || paymentHint) && (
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
}: {
  tariffs: Tariff[];
  subscription: Subscription;
  promoEnabled: boolean;
}) {
  const [selection, setSelection] = useState('');
  const chosen =
    tariffs.find((item) => item.code === selection) ??
    tariffs.find((item) => item.duration_days === 30) ??
    tariffs[0];
  const active = subscriptionTone(subscription) === 'premium';
  const action = subscription.actions.find(
    (item) => item.code === (active ? 'renew' : 'subscribe'),
  );
  if (!chosen)
    return (
      <>
        <p>Тариф Pro скоро появится.</p>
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
                onChange={() => {
                  setSelection(tariff.code);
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
      />
    </>
  );
}

const headings = {
  trial: 'Продолжайте подготовку без перерыва',
  'trial-ending': 'Продолжайте подготовку без перерыва',
  expired: 'Пробный период закончился',
  none: 'Готовьтесь к ОРТ с Pro',
  premium: 'У вас Pro',
};

export function PremiumPage() {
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
      <div className="premium-layout">
        <section className="premium-panel" aria-labelledby="premium-benefits">
          <h2 id="premium-benefits">Что даёт Pro</h2>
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
                  Pro{data.isActive && <small>Ваш план</small>}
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
            {tone === 'premium' ? 'Текущий тариф' : 'Тариф Pro'}
          </h2>
          {tone === 'premium' && (
            <p>Pro {formatEndsOn(data.periodEndsOn)}</p>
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
                tariffs={tariffs.data.items.filter(
                  (tariff) => tariff.code === 'pro',
                )}
                promoEnabled={tariffs.data.promo_enabled}
                subscription={data}
              />
            ))}
        </section>
      </div>
    </div>
  );
}
