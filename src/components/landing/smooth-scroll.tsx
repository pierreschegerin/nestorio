"use client";

import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

export function SmoothScroll() {
  return (
    <ReactLenis
      root
      options={{
        anchors: true,
        lerp: 0.1,
        respectReducedMotion: true,
      }}
    />
  );
}
