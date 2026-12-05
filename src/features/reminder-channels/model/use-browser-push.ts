import { useCallback, useEffect, useState } from 'react';
import { removePushSubscription, savePushSubscription } from '../api/reminders';
import {
  detectPushSupport,
  readPushEnvironment,
  type PushSupport,
} from './push';
import {
  currentPushSubscription,
  PushPermissionError,
  subscribeThisBrowser,
} from './browser-push';

export interface BrowserPush {
  support: PushSupport;
  subscribed: boolean;
  busy: boolean;
  error: 'permission' | 'failed' | undefined;
  enable: (vapidPublicKey: string) => Promise<boolean>;
  disable: () => Promise<boolean>;
}

/** State of web push on this device: support, subscription, enable/disable. */
export function useBrowserPush(onChanged: () => void): BrowserPush {
  const [support, setSupport] = useState<PushSupport>(() =>
    detectPushSupport(readPushEnvironment()),
  );
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BrowserPush['error']>();

  useEffect(() => {
    let active = true;
    currentPushSubscription()
      .then((subscription) => {
        if (active) setSubscribed(Boolean(subscription));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const enable = useCallback(
    async (vapidPublicKey: string) => {
      setBusy(true);
      setError(undefined);
      try {
        const subscription = await subscribeThisBrowser(vapidPublicKey);
        try {
          await savePushSubscription(subscription.toJSON());
        } catch (failure) {
          await subscription.unsubscribe().catch(() => false);
          throw failure;
        }
        setSubscribed(true);
        onChanged();
        return true;
      } catch (failure) {
        if (failure instanceof PushPermissionError) {
          setError('permission');
          setSupport(detectPushSupport(readPushEnvironment()));
        } else setError('failed');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [onChanged],
  );

  const disable = useCallback(async () => {
    setBusy(true);
    setError(undefined);
    try {
      const subscription = await currentPushSubscription();
      if (subscription) {
        await removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      onChanged();
      return true;
    } catch {
      setError('failed');
      return false;
    } finally {
      setBusy(false);
    }
  }, [onChanged]);

  return { support, subscribed, busy, error, enable, disable };
}
