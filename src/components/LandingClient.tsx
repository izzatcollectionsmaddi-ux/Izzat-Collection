"use client";

import dynamic from "next/dynamic";
import { ArrowDown, ArrowRight } from "lucide-react";
import {
  Component,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AppHeader } from "@/components/ui/AppHeader";
import { CinematicCursor, MagneticButton } from "@/components/ui/CinematicCursor";
import { useMotionPreferences } from "@/components/ui/MotionContext";
import { RouteTransition } from "@/components/ui/RouteTransition";
import { useTranslation } from "@/i18n/context";
import { LandingFallback2D } from "./landing/LandingFallback2D";

const LazyLandingCanvas = dynamic(() => import("./landing/LandingCanvas"), {
  ssr: false,
});

const EMPTY_SUB = () => () => {};

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function LandingClient({
  isLoggedIn = false,
}: {
  isLoggedIn?: boolean;
}) {
  const { lang, t } = useTranslation();
  const { isLite, webglSupported, reportSlowPerformance } = useMotionPreferences();
  const hydrated = useSyncExternalStore(
    EMPTY_SUB,
    () => true,
    () => false
  );

  const [activeScene, setActiveScene] = useState(0);
  const [loadPct, setLoadPct] = useState(12);
  const [counterDone, setCounterDone] = useState(false);

  const scrollProgressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const primaryHref = isLoggedIn ? "/owner/dashboard" : "/owner/login";
  const primaryLabel = isLoggedIn ? t.ownerLoggedInCta : t.ownerLoginButton;
  const use3DStage = hydrated && !isLite && webglSupported;

  // Brief non-blocking loading counter on first entrance
  useEffect(() => {
    if (isLite || counterDone) return;
    let rafId = 0;
    const start = performance.now();
    const duration = 620;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = Math.round(eased * 100);
      setLoadPct(val);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        window.setTimeout(() => setCounterDone(true), 220);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLite, counterDone]);

  // Track pointer globally for subtle 3D light-ring tilt response
  useEffect(() => {
    if (!use3DStage) return;
    const handlePointer = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", handlePointer, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointer);
  }, [use3DStage]);

  // Lenis + GSAP ScrollTrigger scroll storytelling (dynamically imported when motion is on)
  useEffect(() => {
    const updateFromScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const sceneFloat = ratio * 4;
      scrollProgressRef.current = sceneFloat;
      const rounded = Math.max(0, Math.min(4, Math.round(sceneFloat)));
      setActiveScene((prev) => (prev === rounded ? prev : rounded));
    };

    window.addEventListener("scroll", updateFromScroll, { passive: true });
    updateFromScroll();

    if (isLite) {
      return () => window.removeEventListener("scroll", updateFromScroll);
    }

    let cancelled = false;
    let rafId = 0;
    let lenisInstance: { raf: (t: number) => void; destroy: () => void } | null = null;
    let triggerKillers: Array<() => void> = [];

    Promise.all([
      import("lenis"),
      import("gsap"),
      import("gsap/ScrollTrigger"),
    ])
      .then(([lenisMod, gsapMod, stMod]) => {
        if (cancelled) return;
        const LenisCtor = lenisMod.default;
        const gsap = gsapMod.default;
        const ScrollTrigger = stMod.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        const lenis = new LenisCtor({
          duration: 1.05,
          smoothWheel: true,
          touchMultiplier: 1.4,
        });
        lenisInstance = lenis;
        lenis.on("scroll", ScrollTrigger.update);

        const loop = (time: number) => {
          lenis.raf(time);
          rafId = window.requestAnimationFrame(loop);
        };
        rafId = window.requestAnimationFrame(loop);

        const root = containerRef.current;
        if (root) {
          const st = ScrollTrigger.create({
            trigger: root,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.35,
            onUpdate: (self) => {
              const p = self.progress * 4;
              scrollProgressRef.current = p;
              const rounded = Math.max(0, Math.min(4, Math.round(p)));
              setActiveScene((prev) => (prev === rounded ? prev : rounded));
            },
          });
          triggerKillers.push(() => st.kill());
        }
      })
      .catch(() => {
        // Fallback to native scroll listener already attached above
      });

    return () => {
      cancelled = true;
      window.removeEventListener("scroll", updateFromScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      triggerKillers.forEach((kill) => kill());
      triggerKillers = [];
      lenisInstance?.destroy();
    };
  }, [isLite]);

  const headlineFontSize =
    lang === "te"
      ? "clamp(2.1rem, 6.2vw, 5.15rem)"
      : "clamp(2.65rem, 8.2vw, 7.15rem)";

  const scenes = [
    {
      num: "01",
      eyebrow: t.scene1Eyebrow,
      start: t.scene1TitleStart,
      accent: t.scene1TitleAccent,
      desc: t.heroSubtitle,
      showCta: true,
      showScrollCue: true,
    },
    {
      num: "02",
      eyebrow: t.scene2Eyebrow,
      start: t.scene2TitleStart,
      accent: t.scene2TitleAccent,
      desc: t.scene2Desc,
      showCta: false,
      showScrollCue: false,
    },
    {
      num: "03",
      eyebrow: t.scene3Eyebrow,
      start: t.scene3TitleStart,
      accent: t.scene3TitleAccent,
      desc: t.scene3Desc,
      showCta: false,
      showScrollCue: false,
    },
    {
      num: "04",
      eyebrow: t.scene4Eyebrow,
      start: t.scene4TitleStart,
      accent: t.scene4TitleAccent,
      desc: t.scene4Desc,
      showCta: false,
      showScrollCue: false,
    },
    {
      num: "05",
      eyebrow: t.scene5Eyebrow,
      start: t.scene5TitleStart,
      accent: t.scene5TitleAccent,
      desc: t.scene5Desc,
      showCta: true,
      showScrollCue: false,
    },
  ];

  return (
    <div ref={containerRef} className="relative min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <CinematicCursor />

      <AppHeader
        showOwnerLoginCta
        ownerLoginHref={primaryHref}
        ownerLoginLabel={primaryLabel}
      />

      {/* Sticky ambient 3D viewport behind scroll narrative (only when 3D enabled) */}
      {use3DStage ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <CanvasErrorBoundary fallback={null}>
            <LazyLandingCanvas
              scrollProgressRef={scrollProgressRef}
              pointerRef={pointerRef}
              onSlowPerformance={reportSlowPerformance}
            />
          </CanvasErrorBoundary>
          {/* Contrast scrims ensuring readable copy at every viewport size */}
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg)]/45 via-transparent to-[var(--bg)]/85 lg:bg-gradient-to-r lg:from-[var(--bg)]/92 lg:via-[var(--bg)]/55 lg:to-transparent" />
        </div>
      ) : null}

      {/* Initial thin counter bar on first load (never blocks page interaction) */}
      {!isLite && !counterDone ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-3.5 py-2 backdrop-blur-md sm:bottom-6 sm:left-6"
        >
          <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--gold)]">
            {String(loadPct).padStart(2, "0")}%
          </span>
          <span className="h-px w-16 overflow-hidden bg-[var(--border-strong)]">
            <span
              className="block h-full bg-[var(--gold)] transition-[width] duration-75"
              style={{ width: `${loadPct}%` }}
            />
          </span>
        </div>
      ) : null}

      {/* Chapter progress rail (desktop) */}
      <nav
        aria-label="Story chapters"
        className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 lg:flex"
      >
        {scenes.map((scene, idx) => (
          <a
            key={scene.num}
            href={`#scene-${scene.num}`}
            className="group flex items-center gap-2.5 py-1 text-right"
          >
            <span
              className={`font-mono text-[11px] tracking-[0.14em] transition-colors ${
                activeScene === idx
                  ? "font-semibold text-[var(--gold)]"
                  : "text-[var(--muted)] group-hover:text-[var(--text)]"
              }`}
            >
              {scene.num}
            </span>
            <span
              className={`h-px transition-all duration-300 ${
                activeScene === idx
                  ? "w-7 bg-[var(--gold)]"
                  : "w-3 bg-[var(--border-strong)] group-hover:w-5"
              }`}
            />
          </a>
        ))}
      </nav>

      <RouteTransition>
        <main className="relative z-10 mx-auto max-w-[1100px] px-5 sm:px-6">
          {scenes.map((scene, idx) => (
            <section
              key={scene.num}
              id={`scene-${scene.num}`}
              data-scene-index={idx}
              className="flex min-h-[82vh] flex-col justify-center py-16 sm:min-h-[88vh] sm:py-24"
            >
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7">
                  <p className="editorial-kicker text-[var(--gold-text)]">
                    {scene.eyebrow}
                  </p>

                  <h1
                    className={`font-editorial-display font-normal text-[var(--text)] ${
                      lang === "te" ? "leading-[1.22]" : "leading-[1.02] tracking-[-0.025em]"
                    }`}
                    style={{ fontSize: headlineFontSize }}
                  >
                    {scene.start}
                    <em className="not-italic font-semibold text-[var(--gold)]">
                      {scene.accent}
                    </em>
                  </h1>

                  <p className="max-w-lg text-base leading-relaxed text-[var(--muted)] sm:text-lg">
                    {scene.desc}
                  </p>

                  {scene.showCta ? (
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <MagneticButton
                        href={primaryHref}
                        className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] px-8 text-base font-semibold text-[var(--accent-fg)] shadow-[0_0_32px_rgba(255,178,85,0.28)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        <span>{primaryLabel}</span>
                        <ArrowRight className="h-4 w-4" />
                      </MagneticButton>
                    </div>
                  ) : null}

                  {scene.showScrollCue ? (
                    <a
                      href="#scene-02"
                      className="inline-flex min-h-[48px] items-center gap-2 pt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--muted)] transition-colors hover:text-[var(--gold)]"
                    >
                      <span>{t.scrollToExplore}</span>
                      <ArrowDown className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>

                {/* Inline 2D visual fallback when 3D WebGL is off / Lite mode */}
                {!use3DStage ? (
                  <div className="flex items-center justify-center lg:col-span-5">
                    <LandingFallback2D sceneIndex={idx} />
                  </div>
                ) : null}
              </div>
            </section>
          ))}
        </main>
      </RouteTransition>
    </div>
  );
}
