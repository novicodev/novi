"use client";

import type { InvitationMusic } from "@/invitations/runtime/types";
import { useMusicPlayback } from "@/invitations/kit/music/useMusicPlayback";

export function CatalinaMusic({ music }: { music: InvitationMusic }) {
  const { audioRef, isPlaying, toggle, stop } = useMusicPlayback();
  const actionLabel = isPlaying ? "Pausar música" : "Reproducir música";

  return (
    <>
      <div className="music-card" aria-label="Control de música">
        <span className="music-note" aria-hidden="true">♫</span>
        <div>
          <p className="music-label">Música de fondo</p>
          <strong>{music.title}</strong>
          <small>{music.artist || "Canción de la noche"}</small>
        </div>
        <button
          type="button"
          className={isPlaying ? "music-inline-btn is-playing" : "music-inline-btn"}
          aria-pressed={isPlaying}
          aria-label={actionLabel}
          onClick={toggle}
        >
          {isPlaying ? "❚❚" : "▶"}
        </button>
      </div>
      <audio ref={audioRef} preload="none" loop src={music.src} onEnded={stop} onPause={stop} />
      <button
        className={isPlaying ? "music-fab is-playing" : "music-fab"}
        type="button"
        aria-pressed={isPlaying}
        aria-label={actionLabel}
        onClick={toggle}
      >
        <span className="music-fab-icon" aria-hidden="true">{isPlaying ? "❚❚" : "♪"}</span>
        <span>{isPlaying ? "Pausar" : "Música"}</span>
      </button>
    </>
  );
}
