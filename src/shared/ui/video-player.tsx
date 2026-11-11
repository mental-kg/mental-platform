import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Captions,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from './button';
import './video-player.css';

function timestamp(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(value / 60))}:${String(value % 60).padStart(2, '0')}`;
}

function applyCaptions(video: HTMLVideoElement | null, enabled: boolean) {
  const track = video?.textTracks[0];
  if (track) track.mode = enabled ? 'showing' : 'hidden';
}

export interface VideoPlayerProps {
  src: string;
  title: string;
  poster?: string;
  captions?: string;
  chapters?: readonly { time: number; title: string }[];
  transcript?: string;
  inactive?: boolean;
  onEnded?: () => void;
  onProgress?: (fraction: number) => void;
}

/** Native media playback with accessible, app-owned controls; no automatic playback. */
export function VideoPlayer({
  src,
  title,
  poster,
  captions,
  chapters = [],
  transcript,
  inactive = false,
  onEnded,
  onProgress,
}: VideoPlayerProps) {
  const media = useRef<HTMLVideoElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const speedMenu = useRef<HTMLDivElement>(null);
  const speedTrigger = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [subtitles, setSubtitles] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState(false);
  const [playError, setPlayError] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);

  useEffect(() => {
    const video = media.current;
    const onVisibility = () => {
      if (document.hidden) video?.pause();
    };
    const onFullscreen = () => {
      setFullscreen(document.fullscreenElement === root.current);
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      video?.pause();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, []);
  useEffect(() => {
    if (inactive) media.current?.pause();
  }, [inactive]);
  useEffect(() => {
    if (!speedOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !speedMenu.current?.contains(event.target)
      )
        setSpeedOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
    };
  }, [speedOpen]);

  function updateCaptions(enabled: boolean) {
    setSubtitles(enabled);
    applyCaptions(media.current, enabled);
  }
  async function togglePlayback() {
    const video = media.current;
    if (!video || inactive || error) return;
    setPlayError(false);
    if (!video.paused) {
      video.pause();
      return;
    }
    try {
      await video.play();
    } catch {
      setPlayError(true);
    }
  }
  function seek(value: number) {
    const video = media.current;
    if (!video || !duration) return;
    video.currentTime = Math.min(duration, Math.max(0, value));
    setTime(video.currentTime);
  }
  function toggleMute() {
    const video = media.current;
    if (video) video.muted = !video.muted;
  }
  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === root.current)
        await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === ' ' || event.key.toLowerCase() === 'k') {
      event.preventDefault();
      void togglePlayback();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      seek(time + (event.key === 'ArrowLeft' ? -5 : 5));
    } else if (event.key.toLowerCase() === 'm') toggleMute();
    else if (event.key.toLowerCase() === 'f') void toggleFullscreen();
  }

  return (
    <div className="video-lesson">
      <div
        ref={root}
        className="video-player"
        role="region"
        aria-label={`Видеоурок: ${title}`}
        tabIndex={0}
        onKeyDown={handleKey}
      >
        <div className="video-player__screen">
          <video
            ref={media}
            src={src}
            poster={poster}
            crossOrigin="anonymous"
            playsInline
            preload="metadata"
            aria-label={title}
            onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              setDuration(Number.isFinite(video.duration) ? video.duration : 0);
              video.playbackRate = rate;
              updateCaptions(subtitles);
            }}
            onDurationChange={(event) => {
              const value = event.currentTarget.duration;
              if (Number.isFinite(value)) setDuration(value);
            }}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              setTime(video.currentTime);
              if (Number.isFinite(video.duration) && video.duration > 0)
                onProgress?.(video.currentTime / video.duration);
            }}
            onPlaying={() => {
              setPlaying(true);
              setWaiting(false);
            }}
            onPause={() => {
              setPlaying(false);
              setWaiting(false);
            }}
            onWaiting={() => {
              setWaiting(true);
            }}
            onCanPlay={() => {
              setWaiting(false);
            }}
            onError={() => {
              setError(true);
              setWaiting(false);
              setPlaying(false);
            }}
            onVolumeChange={(event) => {
              setVolume(event.currentTarget.volume);
              setMuted(event.currentTarget.muted);
            }}
            onEnded={() => {
              setPlaying(false);
              onEnded?.();
            }}
          >
            {captions && (
              <track
                kind="captions"
                src={captions}
                srcLang="ru"
                label="Русский"
                default
                onLoad={() => {
                  updateCaptions(subtitles);
                }}
              />
            )}
          </video>
          {!playing && !error && (
            <button
              className="video-player__big-play"
              onClick={() => void togglePlayback()}
              aria-label={
                time >= duration && duration > 0
                  ? 'Посмотреть ещё раз'
                  : 'Воспроизвести видео'
              }
            >
              <Play size={32} fill="currentColor" />
            </button>
          )}
          {waiting && !error && (
            <span className="video-player__loading" role="status">
              Загружаем видео…
            </span>
          )}
          {error && (
            <div className="video-player__error">
              <p role="alert">Не удалось загрузить видео.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setError(false);
                  media.current?.load();
                }}
              >
                Попробовать снова
              </Button>
            </div>
          )}
        </div>
        <div className="video-player__controls">
          <input
            className="video-player__seek"
            type="range"
            aria-label="Позиция видео"
            aria-valuetext={`${timestamp(time)} из ${timestamp(duration)}`}
            min={0}
            max={duration || 1}
            step={0.1}
            value={time}
            disabled={!duration || error}
            onChange={(event) => {
              seek(Number(event.target.value));
            }}
          />
          <div className="video-player__toolbar">
            <button
              className="video-player__control"
              disabled={error}
              onClick={() => void togglePlayback()}
              aria-label={playing ? 'Приостановить видео' : 'Продолжить видео'}
            >
              {playing ? (
                <Pause size={22} fill="currentColor" />
              ) : (
                <Play size={22} fill="currentColor" />
              )}
            </button>
            <button
              className="video-player__control video-player__skip"
              disabled={!duration || error}
              onClick={() => {
                seek(time - 10);
              }}
              aria-label="Назад на 10 секунд"
            >
              <RotateCcw size={20} />
              <span>10</span>
            </button>
            <button
              className="video-player__control video-player__skip"
              disabled={!duration || error}
              onClick={() => {
                seek(time + 10);
              }}
              aria-label="Вперёд на 10 секунд"
            >
              <RotateCw size={20} />
              <span>10</span>
            </button>
            <span className="video-player__time">
              {timestamp(time)} <span>/ {timestamp(duration)}</span>
            </span>
            <div className="video-player__volume">
              <button
                className="video-player__control"
                onClick={toggleMute}
                aria-label={
                  muted || volume === 0
                    ? 'Включить звук видео'
                    : 'Выключить звук видео'
                }
              >
                {muted || volume === 0 ? (
                  <VolumeX size={21} />
                ) : (
                  <Volume2 size={21} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label="Громкость видео"
                onChange={(event) => {
                  if (media.current) {
                    media.current.volume = Number(event.target.value);
                    media.current.muted = false;
                  }
                }}
              />
            </div>
            <div
              ref={speedMenu}
              className="video-player__speed"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setSpeedOpen(false);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && speedOpen) {
                  event.stopPropagation();
                  setSpeedOpen(false);
                  speedTrigger.current?.focus();
                }
              }}
            >
              <button
                ref={speedTrigger}
                className="video-player__control"
                aria-label="Скорость воспроизведения"
                aria-expanded={speedOpen}
                onClick={() => {
                  setSpeedOpen(!speedOpen);
                }}
              >
                {rate}×
              </button>
              {speedOpen && (
                <div
                  className="video-player__rates"
                  role="group"
                  aria-label="Выберите скорость"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
                    <button
                      key={speed}
                      aria-pressed={rate === speed}
                      onClick={() => {
                        if (media.current) media.current.playbackRate = speed;
                        setRate(speed);
                        setSpeedOpen(false);
                        speedTrigger.current?.focus();
                      }}
                    >
                      {speed}×
                    </button>
                  ))}
                </div>
              )}
            </div>
            {captions && (
              <button
                className="video-player__control"
                aria-label="Субтитры"
                aria-pressed={subtitles}
                onClick={() => {
                  updateCaptions(!subtitles);
                }}
              >
                <Captions size={22} />
              </button>
            )}
            <button
              className="video-player__control"
              aria-label={
                fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'
              }
              onClick={() => void toggleFullscreen()}
            >
              {fullscreen ? <Minimize size={21} /> : <Maximize size={21} />}
            </button>
          </div>
          {(playError || fullscreenError) && (
            <p className="video-player__notice" role="status">
              {playError
                ? 'Нажмите воспроизведение ещё раз.'
                : 'Полный экран недоступен в этом браузере. Видео можно смотреть здесь.'}
            </p>
          )}
        </div>
      </div>
      {chapters.length > 0 && (
        <nav className="video-lesson__chapters" aria-label="Главы видео">
          {chapters.map((chapter, index) => (
            <button
              key={chapter.time}
              aria-current={
                time + 0.01 >= chapter.time &&
                time + 0.01 < (chapters[index + 1]?.time ?? Infinity)
                  ? 'true'
                  : undefined
              }
              onClick={() => {
                seek(chapter.time);
              }}
            >
              <span>{timestamp(chapter.time)}</span>
              {chapter.title}
            </button>
          ))}
        </nav>
      )}
      {transcript && (
        <details className="video-lesson__transcript">
          <summary>Текст видеоурока</summary>
          <p>{transcript}</p>
        </details>
      )}
    </div>
  );
}
