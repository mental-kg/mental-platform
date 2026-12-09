import { useState } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useQuery } from '@tanstack/react-query';
import { subscriptionOptions } from '@/entities/subscription';
import { trialHourglassIllustration } from '@/shared/illustrations';
import { pluralRu } from '@/shared/lib/plural-ru';
import { Button } from '@/shared/ui';
import './trial-welcome-dialog.css';

const PENDING_KEY = 'mental.trial-welcome';

/** Called right after a new account is created: the next screen greets the student once. */
export function markTrialWelcomePending() {
  try {
    sessionStorage.setItem(PENDING_KEY, 'pending');
  } catch {
    // Without storage the greeting is simply skipped.
  }
}

function isPending() {
  try {
    return sessionStorage.getItem(PENDING_KEY) === 'pending';
  } catch {
    return false;
  }
}

function clearPending() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * Одно окно после регистрации: пробный период бесплатный, через N дней он
 * закончится. Показывается только если сервер правда выдал пробный период,
 * и только один раз.
 */
export function TrialWelcomeDialog() {
  const [pending, setPending] = useState(isPending);
  const { data } = useQuery({ ...subscriptionOptions(), enabled: pending });
  if (!pending || !data?.isTrial || !data.isActive || data.daysLeft < 1)
    return null;
  const days = data.daysLeft;
  const word = pluralRu(days, ['день', 'дня', 'дней']);
  return (
    <AlertDialog.Root
      open
      onOpenChange={(open) => {
        if (open) return;
        clearPending();
        setPending(false);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog-content trial-welcome">
          <img
            className="trial-welcome__picture"
            src={trialHourglassIllustration}
            alt=""
            width={132}
            height={99}
          />
          <AlertDialog.Title className="trial-welcome__title">
            {String(days)} {word} бесплатно
          </AlertDialog.Title>
          <AlertDialog.Description className="trial-welcome__text">
            Мы открыли вам все занятия, план и практику на пробный период. Через{' '}
            {String(days)} {word} он закончится, и дальше занятия по плану будут
            доступны по подписке. Пробники ОРТ остаются бесплатными. Мы напомним
            заранее.
          </AlertDialog.Description>
          <AlertDialog.Action asChild>
            <Button className="trial-welcome__button">Начать заниматься</Button>
          </AlertDialog.Action>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
