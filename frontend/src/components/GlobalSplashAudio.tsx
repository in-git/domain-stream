/**
 * 开屏音频全局播放器
 * ------------------------------------------------------------------
 * 音频从 SplashScreen 挪到 App 顶层挂载：开屏关闭后仍继续播放。
 * 只在图片开屏场景播放；视频开屏（旧配置 / 画布背景视频）自带声音，不叠加。
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { publicFileUrl, useSystemInfo } from '../lib/systemInfo';
import { parseSplashCanvas, resolveSplashMode } from '../lib/splashCanvas';
import { usePortrait } from '../lib/usePortrait.ts';

/** 用户第一次交互的事件：浏览器只允许在这些事件之后播放带声音的媒体 */
const GESTURE_EVENTS = ['pointerdown', 'keydown', 'touchstart'] as const;

/** 自动播放被拦截时，等用户首次交互再补播 */
function resumeAfterGesture(resume: () => void): () => void {
  const cleanup = () => {
    GESTURE_EVENTS.forEach((name) => window.removeEventListener(name, handler, true));
  };
  const handler = () => {
    cleanup();
    resume();
  };
  GESTURE_EVENTS.forEach((name) => window.addEventListener(name, handler, true));
  return cleanup;
}

let audioDuration = 0;
const durationListeners = new Set<() => void>();

function subscribeDuration(listener: () => void): () => void {
  durationListeners.add(listener);
  return () => durationListeners.delete(listener);
}

function snapshotDuration(): number {
  return audioDuration;
}

function serverSnapshotDuration(): number {
  return 0;
}

function publishDuration(ms: number): void {
  if (audioDuration === ms) return;
  audioDuration = ms;
  durationListeners.forEach((listener) => listener());
}

/** 开屏未配置时长时，用全局音频的实际时长兜底 */
export function useSplashAudioDuration(): number {
  return useSyncExternalStore(subscribeDuration, snapshotDuration, serverSnapshotDuration);
}

export function GlobalSplashAudio() {
  const { config } = useSystemInfo();
  const audioRef = useRef<HTMLAudioElement>(null);

  const portrait = usePortrait();
  const canvasDoc = parseSplashCanvas(config.splashCanvas);
  const canvas = canvasDoc ? (portrait ? canvasDoc.mobile : canvasDoc.pc) : null;
  const legacyMode = canvasDoc ? null : resolveSplashMode(config);
  const hasLegacyVideo =
    legacyMode === 'video'
      ? Boolean(
          publicFileUrl(config.splashVideoLandscapeUrl || config.splashVideoUrl) ||
            publicFileUrl(config.splashVideoPortraitUrl)
        )
      : false;
  const hasCanvasVideo = Boolean(canvas?.backgroundVideo);
  const audioUrl = hasLegacyVideo || hasCanvasVideo ? '' : publicFileUrl(config.splashAudioUrl);

  useEffect(() => {
    if (!audioUrl) publishDuration(0);
  }, [audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let stopGesture = () => {};
    void audio.play().catch(() => {
      stopGesture = resumeAfterGesture(() => {
        void audio.play().catch(() => {});
      });
    });
    return () => {
      stopGesture();
      audio.pause();
    };
  }, [audioUrl]);

  if (!audioUrl) return null;

  return (
    <audio
      ref={audioRef}
      src={audioUrl}
      autoPlay
      onLoadedMetadata={(event) => {
        const seconds = event.currentTarget.duration;
        if (Number.isFinite(seconds) && seconds > 0) {
          publishDuration(Math.round(seconds * 1000));
        }
      }}
      className="hidden"
    />
  );
}

export default GlobalSplashAudio;
