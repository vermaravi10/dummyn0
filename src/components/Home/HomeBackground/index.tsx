"use client";

import styled from "styled-components";

/**
 * HomeBackground
 *
 * Layers (back → front):
 *  1. Radial arcs on the LEFT and RIGHT edges (stronger at edge, fading to
 *     white towards the center). Driven by tokens in globals.scss.
 *  2. A sparse, static grid — single lines, no adjacent duplicates. Masked
 *     so it reads strongly in the arc zones and softens in the middle.
 *  3. A handful of individually-rendered vertical and horizontal "rails".
 *     Each rail is a thin faint line with a bright glow travelling along
 *     it on a long loop (aura.build-style light flow). Positions cluster
 *     around the arc zones so the animation feels grounded in the color.
 *
 * Implementation notes:
 *  • Rails use CSS custom properties (--pos, --duration, --delay, --length)
 *    applied via inline `style`. The styled component itself is static,
 *    which means server and client SC hashes always match (no hydration
 *    mismatches from dynamic interpolation).
 *  • Everything is CSS-only, fixed-position, pointer-events:none.
 */

type Rail = {
  pos: string;
  duration: number;
  delay?: number;
  length?: string;
};

const VERTICAL_RAILS: Rail[] = [
  { pos: "9%", duration: 7, delay: 0, length: "34%" },
  { pos: "22%", duration: 9, delay: 4, length: "28%" },
  { pos: "78%", duration: 8, delay: 2, length: "30%" },
  { pos: "91%", duration: 7.5, delay: 6, length: "36%" },
];

const HORIZONTAL_RAILS: Rail[] = [
  { pos: "14%", duration: 9, delay: 0, length: "36%" },
  { pos: "34%", duration: 10, delay: 3, length: "32%" },
  { pos: "58%", duration: 8.5, delay: 6, length: "34%" },
  { pos: "80%", duration: 11, delay: 2, length: "38%" },
];

const railVars = (r: Rail): React.CSSProperties =>
  ({
    "--pos": r.pos,
    "--duration": `${r.duration}s`,
    "--delay": `${-(r.delay ?? 0)}s`,
    "--length": r.length ?? "30%",
  }) as React.CSSProperties;

export const HomeBackground = () => {
  return (
    <BackgroundRoot aria-hidden>
      <GridLayer />

      {VERTICAL_RAILS.map((rail, i) => (
        <VerticalRail key={`v-${i}`} style={railVars(rail)}>
          <span />
        </VerticalRail>
      ))}

      {HORIZONTAL_RAILS.map((rail, i) => (
        <HorizontalRail key={`h-${i}`} style={railVars(rail)}>
          <span />
        </HorizontalRail>
      ))}
    </BackgroundRoot>
  );
};

const BackgroundRoot = styled.div`
  /* Constrain animated effects (arc gradients, grid pulses) to the first
     viewport. The rest of the page is served by the base page background
     (see <main className="bg-background">), so scrolling below the hero
     reveals a calm, uncolored surface without any animation.

     A fade-out mask at the bottom edge blends the colored hero surface
     into the white page background so there is no visible seam when
     transitioning from the animated hero into the sections below (e.g.
     "My Projects" for logged-in users). */
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100vh;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: var(--home-main-gradient);
  mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 72%,
    rgba(0, 0, 0, 0.4) 90%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 72%,
    rgba(0, 0, 0, 0.4) 90%,
    transparent 100%
  );
`;

const GridLayer = styled.div`
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
      to right,
      var(--home-grid-line) 1px,
      transparent 1px
    ),
    linear-gradient(to bottom, var(--home-grid-line) 1px, transparent 1px);
  background-size: 220px 220px;
  background-position: center center;

  /* Visible on the left/right, faded in the middle — lines up with the
     radial arcs and keeps the center clean behind the headline. */
  mask-image: linear-gradient(
    90deg,
    #000 0%,
    rgba(0, 0, 0, 0.18) 50%,
    #000 100%
  );
  -webkit-mask-image: linear-gradient(
    90deg,
    #000 0%,
    rgba(0, 0, 0, 0.18) 50%,
    #000 100%
  );

  @media (max-width: 768px) {
    display: none;
  }
`;

const VerticalRail = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  left: var(--pos);
  overflow: hidden;
  pointer-events: none;

  @media (max-width: 768px) {
    display: none;
  }

  > span {
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: var(--length);
    background: linear-gradient(
      180deg,
      transparent 0%,
      var(--home-grid-pulse) 45%,
      var(--home-grid-pulse) 55%,
      transparent 100%
    );
    filter: drop-shadow(0 0 6px var(--home-grid-pulse));
    animation: home-pulse-y var(--duration) linear infinite;
    animation-delay: var(--delay);
    will-change: transform;
  }
`;

const HorizontalRail = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  top: var(--pos);
  overflow: hidden;
  pointer-events: none;

  @media (max-width: 768px) {
    display: none;
  }

  > span {
    position: absolute;
    top: 0;
    left: 0;
    height: 1px;
    width: var(--length);
    background: linear-gradient(
      90deg,
      transparent 0%,
      var(--home-grid-pulse) 45%,
      var(--home-grid-pulse) 55%,
      transparent 100%
    );
    filter: drop-shadow(0 0 6px var(--home-grid-pulse));
    animation: home-pulse-x var(--duration) linear infinite;
    animation-delay: var(--delay);
    will-change: transform;
  }
`;

export default HomeBackground;
