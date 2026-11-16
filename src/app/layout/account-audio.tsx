import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  preferencesOptions,
  useUpdatePreferences,
} from '@/entities/preference';
import {
  AudioPreferenceContext,
  setFeedbackSoundPreference,
} from '@/shared/lib/audio';

export function AccountAudio({ children }: { children: ReactNode }) {
  const preferences = useQuery(preferencesOptions());
  const update = useUpdatePreferences();
  const sound = preferences.data?.sound;
  useEffect(() => {
    if (sound !== undefined) setFeedbackSoundPreference(sound);
  }, [sound]);

  return (
    <AudioPreferenceContext.Provider
      value={(next) => {
        if (sound === undefined) return;
        update.mutate(
          { sound: next },
          {
            onSuccess: (settings) => {
              setFeedbackSoundPreference(settings.sound);
            },
            onError: () => {
              setFeedbackSoundPreference(sound);
            },
          },
        );
      }}
    >
      {children}
    </AudioPreferenceContext.Provider>
  );
}
