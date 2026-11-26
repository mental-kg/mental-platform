import { useSyncExternalStore } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
const storageKey = 'mental-theme';
const changeEvent = 'mental:theme-change';

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(storageKey);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(preference: ThemePreference) {
  const dark =
    preference === 'dark' ||
    (preference === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.themePreference = preference;
}

export function initializeTheme() {
  const update = () => {
    applyTheme(readPreference());
  };
  update();
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => {
      if (document.documentElement.dataset.themePreference === 'system')
        applyTheme('system');
    });
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) {
      update();
      window.dispatchEvent(new Event(changeEvent));
    }
  });
}

export function setThemePreference(preference: ThemePreference): boolean {
  applyTheme(preference);
  let persisted = true;
  try {
    localStorage.setItem(storageKey, preference);
  } catch {
    persisted = false;
  }
  window.dispatchEvent(new Event(changeEvent));
  return persisted;
}

function subscribe(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener(changeEvent, listener);
  };
}

export function useThemePreference() {
  return useSyncExternalStore(subscribe, () => {
    const value = document.documentElement.dataset.themePreference;
    return value === 'light' || value === 'dark' ? value : 'system';
  });
}
