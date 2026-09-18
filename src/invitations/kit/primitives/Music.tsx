"use client";

import { useMusicPlayback } from "@/invitations/kit/music/useMusicPlayback";

type MusicProps = { src: string | null | undefined; title?: string; className?: string; playLabel?: string; pauseLabel?: string; };

/** Interaction-gated music control; never autoplays and renders nothing without audio. */
export function Music({ src, title = "Música", className, playLabel = "Reproducir música", pauseLabel = "Pausar música" }: MusicProps) {
  const { audioRef, isPlaying, toggle } = useMusicPlayback();
  if (!src?.trim()) return null;
  return <div className={className}><audio ref={audioRef} src={src} loop preload="none" /><button type="button" onClick={() => void toggle()} aria-pressed={isPlaying} aria-label={isPlaying ? pauseLabel : playLabel}>{isPlaying ? "Ⅱ" : "♪"}</button><span>{title}</span></div>;
}
