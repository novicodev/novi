"use client";

import { useRef, useState } from "react";
import { musicUrlPresent } from "../utils/music";

type MusicPlayerProps = {
  musicUrl: string | null | undefined;
  /** Design injection point — the template supplies its own classes (zero editorial tokens here). */
  variant?: string;
  className?: string;
};

/**
 * Shared floating music player (spec: shared-primitives — "MusicPlayer").
 * Behavior-only shell: renders a fixed floating toggle + <audio loop> ONLY
 * when musicUrl is set (zero DOM nodes otherwise — the section adds no
 * visual node), and playback is interaction-gated: no autoplay on mount
 * (browser autoplay policies), play starts on user click. The pulse
 * animation is disabled under prefers-reduced-motion.
 */
export function MusicPlayer({ musicUrl, variant, className }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Early return BEFORE any DOM node: unset URL ⇒ no button, no audio.
  if (!musicUrlPresent(musicUrl)) return null;

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      // Interaction gate — play() only ever runs from a user gesture.
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  const baseClass =
    "fixed bottom-6 right-6 z-50 flex h-12 w-12 items-center justify-center rounded-full shadow-lg animate-pulse motion-reduce:animate-none";
  const classes = className ? `${baseClass} ${className}` : baseClass;

  return (
    <>
      {/* The audio element exists but never autoplays on mount. */}
      <audio ref={audioRef} src={musicUrl ?? undefined} loop preload="none" />
      <button
        type="button"
        onClick={toggle}
        aria-pressed={isPlaying}
        aria-label={isPlaying ? "Pausar música" : "Reproducir música"}
        className={classes}
        data-variant={variant}
      >
        <span aria-hidden="true">{isPlaying ? "⏸" : "♪"}</span>
      </button>
    </>
  );
}