import { createContext } from 'react';

export const AudioPreferenceContext = createContext<
  ((sound: boolean) => void) | undefined
>(undefined);
const preferenceKey = 'mental-lesson-sound';
const listeners = new Set<(enabled: boolean) => void>();
let remembered: boolean | undefined;

export function getFeedbackSoundPreference() {
  try {
    return localStorage.getItem(preferenceKey) !== 'off';
  } catch {
    return remembered ?? true;
  }
}

export function setFeedbackSoundPreference(sound: boolean) {
  remembered = sound;
  try {
    localStorage.setItem(preferenceKey, sound ? 'on' : 'off');
  } catch {
    // Use the in-memory cache when storage is unavailable.
  }
  for (const listen of listeners) listen(sound);
}

export function subscribeFeedbackSound(listen: (sound: boolean) => void) {
  listeners.add(listen);
  function onStorage(event: StorageEvent) {
    if (event.key === preferenceKey) listen(getFeedbackSoundPreference());
  }
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listen);
    window.removeEventListener('storage', onStorage);
  };
}
