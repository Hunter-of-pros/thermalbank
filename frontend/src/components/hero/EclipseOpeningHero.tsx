import * as React from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import "./eclipse-hero.css";

const ECLIPSE_IMAGE_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/b4b7e033-b082-4f09-8ec4-2fabca30c4b4.webp";

const ECLIPSE_VIDEO_URL =
  "https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/48106c12-33c9-4cea-9780-4a080477405e.mp4";

export function EclipseOpeningHero({ onComplete }: { onComplete: () => void }) {
  const reducedMotion = useReducedMotion();
  const [animateIn, setAnimateIn] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [exiting, setExiting] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const completedRef = React.useRef(false);

  const triggerExit = React.useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, reducedMotion ? 50 : 600);
  }, [onComplete, reducedMotion]);

  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = window.requestAnimationFrame(() => setAnimateIn(true));
    const autoTimer = window.setTimeout(triggerExit, 8500);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(autoTimer);
    };
  }, [triggerExit]);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion) return;

    const handlePlaying = () => setIsPlaying(true);
    const handleError = () => setIsPlaying(false);

    video.addEventListener("playing", handlePlaying, { once: true });
    video.addEventListener("error", handleError);

    const startVideo = () => {
      Promise.resolve(video.play?.()).catch(() => setIsPlaying(false));
    };

    if (document.visibilityState === "visible") {
      startVideo();
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible") startVideo();
      else video.pause();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("error", handleError);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [reducedMotion]);

  return (
    <section
      className={`tb-eclipse-stage ${animateIn ? "animate-in" : ""} ${exiting ? "exiting" : ""}`}
      aria-label="ThermalBank Introduction"
    >
      <div className="tb-eclipse-hero">
        <div className="tb-eclipse-badge">
          <span className="tb-eclipse-dot" />
          <span>THERMALBANK / INDUSTRIAL SUSTAINABILITY</span>
        </div>

        <h1 className="tb-eclipse-h1">
          <span>Waste Heat Recovery and Utilization</span>
        </h1>

        <p className="tb-eclipse-subline">
          Turning industrial waste heat into measurable energy opportunities.
        </p>

        <div className="tb-eclipse-actions">
          <button
            type="button"
            className="tb-eclipse-action tb-eclipse-primary"
            onClick={triggerExit}
          >
            Enter ThermalBank <span>→</span>
          </button>
          <button
            type="button"
            className="tb-eclipse-action tb-eclipse-secondary"
            onClick={triggerExit}
          >
            Explore Platform <span>↗</span>
          </button>
        </div>
      </div>

      <div className="tb-eclipse-zone" aria-hidden="true">
        <div className="tb-plate-wrap">
          <img className="tb-plate" src={ECLIPSE_IMAGE_URL} alt="" />
          {!reducedMotion && (
            <video
              ref={videoRef}
              className={`tb-motion-plate ${isPlaying ? "playing" : ""}`}
              muted
              loop
              playsInline
              autoPlay
              preload="auto"
              poster={ECLIPSE_IMAGE_URL}
            >
              <source src={ECLIPSE_VIDEO_URL} type="video/mp4" />
            </video>
          )}
        </div>
      </div>
    </section>
  );
}
