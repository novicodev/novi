"use client";

import { useCallback, useRef, useState } from "react";

export function useMusicPlayback() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
      return;
    }
    audio.pause();
    setIsPlaying(false);
  }, []);

  const stop = useCallback(() => setIsPlaying(false), []);
  /** For `onPlay` and `onPause`: headphones, a call or the lock screen also start and stop it. */
  const sync = useCallback(() => setIsPlaying(audioRef.current ? !audioRef.current.paused : false), []);

  return { audioRef, isPlaying, toggle, stop, sync };
}
