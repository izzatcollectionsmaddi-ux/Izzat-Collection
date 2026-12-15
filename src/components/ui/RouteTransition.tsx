"use client";

import { domAnimation, LazyMotion, m } from "framer-motion";
import type { ReactNode } from "react";
import { useMotionPreferences } from "./MotionContext";

/**
 * Smooth page transition wrapper (fade + subtle zoom) using Framer Motion's
 * slim domAnimation feature bundle. Renders a static div in Lite mode.
 */
export function RouteTransition({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const { isLite } = useMotionPreferences();

  if (isLite) {
    return <div className={className}>{children}</div>;
  }

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
        className={className}
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}
