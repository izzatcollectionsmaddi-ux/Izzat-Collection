"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useMotionPreferences } from "./MotionContext";

/**
 * Custom desktop-only ambient cursor rendered when motion is active on fine pointers.
 * Disappears automatically on touch devices and in Lite / reduced-motion mode.
 */
export function CinematicCursor() {
  const { isLite } = useMotionPreferences();
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (isLite || typeof window === "undefined") {
      const id = window.setTimeout(() => setEnabled(false), 0);
      return () => window.clearTimeout(id);
    }

    const media = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!media.matches) {
      return;
    }

    const enableId = window.setTimeout(() => setEnabled(true), 0);
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let ringX = targetX;
    let ringY = targetY;
    let hoveringInteractive = false;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const el = e.target as HTMLElement | null;
      hoveringInteractive = Boolean(
        el?.closest("a, button, [role='button'], [data-magnetic]")
      );

      if (dotRef.current) {
        dotRef.current.style.opacity = "1";
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.opacity = "1";
      }
    };

    const onLeave = () => {
      if (dotRef.current) dotRef.current.style.opacity = "0";
      if (ringRef.current) ringRef.current.style.opacity = "0";
    };

    const tick = () => {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;

      if (ringRef.current) {
        const scale = hoveringInteractive ? 1.55 : 1;
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) scale(${scale})`;
        ringRef.current.style.borderColor = hoveringInteractive
          ? "rgba(255, 178, 85, 0.85)"
          : "rgba(255, 178, 85, 0.42)";
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(enableId);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [isLite]);

  if (!enabled || isLite) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div
        ref={ringRef}
        className="fixed left-0 top-0 -ml-5 -mt-5 h-10 w-10 rounded-full border border-[var(--gold)]/45 opacity-0 transition-[border-color,opacity] duration-200 will-change-transform"
        style={{ boxShadow: "0 0 24px rgba(255, 178, 85, 0.16)" }}
      />
      <div
        ref={dotRef}
        className="fixed left-0 top-0 -ml-1 -mt-1 h-2 w-2 rounded-full bg-[var(--gold)] opacity-0 transition-opacity duration-150 will-change-transform"
      />
    </div>
  );
}

interface MagneticBaseProps {
  children: ReactNode;
  className?: string;
  strength?: number;
}

type MagneticLinkProps = MagneticBaseProps & {
  href: string;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children">;

type MagneticButtonElementProps = MagneticBaseProps & {
  href?: undefined;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

/**
 * Tactile magnetic pill CTA that subtly attracts toward the desktop cursor.
 * Automatically acts as a static accessible element on touch screens or in Lite mode.
 */
export function MagneticButton(
  props: MagneticLinkProps | MagneticButtonElementProps
) {
  const { isLite } = useMotionPreferences();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLAnchorElement & HTMLButtonElement>(null);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (isLite || e.pointerType !== "mouse") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const strength = props.strength ?? 0.22;
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({
      x: Math.max(-10, Math.min(10, dx)),
      y: Math.max(-8, Math.min(8, dy)),
    });
  };

  const handleLeave = () => {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const transformStyle =
    !isLite && (offset.x !== 0 || offset.y !== 0)
      ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
      : undefined;

  if ("href" in props && typeof props.href === "string") {
    const { href, children, className = "", strength: _s, ...rest } = props;
    void _s;
    return (
      <Link
        ref={ref}
        href={href}
        data-magnetic="true"
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={transformStyle}
        className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
        {...rest}
      >
        {children}
      </Link>
    );
  }

  const { children, className = "", strength: _s, type = "button", ...rest } =
    props as MagneticButtonElementProps;
  void _s;

  return (
    <button
      ref={ref}
      type={type}
      data-magnetic="true"
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={transformStyle}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
