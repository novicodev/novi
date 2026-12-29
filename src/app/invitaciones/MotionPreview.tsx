"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./catalog.module.css";

/**
 * Cover of a design that moves. When most of it is on screen it plays once, in five
 * seconds, and goes back to the still cover. People who asked for less motion or
 * less data only see the cover, and the video is not downloaded.
 */
export function MotionPreview({ video, poster, alt, first = false }: { video: string; poster: string; alt: string; first?: boolean }) {
  const player = useRef<HTMLVideoElement>(null), [playing, setPlaying] = useState(false);
  useEffect(() => {
    const element = player.current;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!element || connection?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.currentTime = 0;
        // A phone in low-power mode refuses to play: the cover stays.
        void element.play().catch(() => setPlaying(false));
      } else element.pause();
    }, { threshold: 0.75 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <>
    <Image src={poster} alt={alt} fill sizes="(max-width: 760px) 76vw, 350px" preload={first} />
    <video ref={player} src={video} muted playsInline preload="none" aria-hidden="true" tabIndex={-1} data-playing={playing || undefined}
      className={styles.motionVideo} onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
  </>;
}
