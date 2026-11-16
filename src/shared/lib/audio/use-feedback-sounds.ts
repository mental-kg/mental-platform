import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AudioPreferenceContext,
  getFeedbackSoundPreference,
  setFeedbackSoundPreference,
  subscribeFeedbackSound,
} from './preference';

type Cue = 'success' | 'mistake' | 'review' | 'complete';
type Note = readonly [frequency: number, offset: number, duration: number];
const scores: Record<Cue, readonly Note[]> = {
  success: [
    [659.25, 0, 0.22],
    [987.77, 0.11, 0.34],
  ],
  mistake: [
    [349.23, 0, 0.2],
    [293.66, 0.13, 0.25],
  ],
  review: [
    [523.25, 0, 0.18],
    [698.46, 0.13, 0.3],
  ],
  complete: [
    [523.25, 0, 0.3],
    [659.25, 0.12, 0.3],
    [783.99, 0.24, 0.3],
    [1046.5, 0.38, 0.6],
  ],
};

// Original synthesized cues. No audio files, downloads or third-party samples.
export function useFeedbackSounds() {
  const [enabled, setEnabled] = useState(getFeedbackSoundPreference);
  const changePreference = useContext(AudioPreferenceContext);
  const enabledRef = useRef(enabled);
  const context = useRef<AudioContext | null>(null);
  const voices = useRef(new Set<OscillatorNode>());
  const mounted = useRef(true);

  const stop = useCallback(() => {
    for (const voice of voices.current) {
      try {
        voice.stop();
      } catch {
        /* Already ended. */
      }
    }
    voices.current.clear();
  }, []);
  useEffect(
    () =>
      subscribeFeedbackSound((value) => {
        enabledRef.current = value;
        setEnabled(value);
        if (!value) stop();
      }),
    [stop],
  );
  // Called synchronously inside a user gesture, before awaiting the answer ACK.
  function prepare() {
    if (!enabledRef.current || !mounted.current) return;
    try {
      context.current ??= new AudioContext();
      if (context.current.state === 'suspended')
        void context.current.resume().catch(() => {});
    } catch {
      /* Sound is optional; unavailable audio never blocks a lesson. */
    }
  }
  function play(cue: Cue) {
    const audio = context.current;
    if (
      !enabledRef.current ||
      !mounted.current ||
      document.hidden ||
      audio?.state !== 'running'
    )
      return;
    stop();
    try {
      for (const [frequency, offset, duration] of scores[cue]) {
        const voice = audio.createOscillator();
        const gain = audio.createGain();
        const at = audio.currentTime + offset;
        voice.type = cue === 'mistake' ? 'triangle' : 'sine';
        voice.frequency.setValueAtTime(frequency, at);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(
          cue === 'mistake' ? 0.035 : 0.07,
          at + 0.012,
        );
        gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
        voice.connect(gain);
        gain.connect(audio.destination);
        voices.current.add(voice);
        voice.onended = () => {
          voice.disconnect();
          gain.disconnect();
          voices.current.delete(voice);
        };
        voice.start(at);
        voice.stop(at + duration + 0.02);
      }
    } catch {
      stop();
    }
  }
  function toggle() {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setFeedbackSoundPreference(next);
    changePreference?.(next);
    if (next) prepare();
    else stop();
  }
  useEffect(() => {
    mounted.current = true;
    const activeVoices = voices.current;
    const onVisibility = () => {
      if (document.hidden) {
        for (const voice of activeVoices) {
          try {
            voice.stop();
          } catch {
            /* Already ended. */
          }
        }
        activeVoices.clear();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      for (const voice of activeVoices) {
        try {
          voice.stop();
        } catch {
          /* Already ended. */
        }
      }
      activeVoices.clear();
      const audio = context.current;
      context.current = null;
      if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
    };
  }, []);
  return { enabled, prepare, play, toggle };
}
