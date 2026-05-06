import styled from "styled-components";

export const CustomHeader = styled.header`
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  width: 100%;
  padding: 20px 60px;
  align-items: center;
  flex-shrink: 0;
  position: fixed;
  top: 0;
  left: 0;
  z-index: 1000;
  background: transparent;
  overflow: visible;

  /* Keep all interactive header children stacked above the
   * progressive-blur layers. The blur container is the first DOM
   * child and is absolutely positioned, so subsequent siblings paint
   * naturally on top of it. */
  > button,
  > img,
  > div:not(:first-child):not([data-menu-layer="true"]) {
    position: relative;
    z-index: 1;
  }

  /* Logo on the left */
  > img {
    justify-self: start;
  }

  /* Navigation in the center */
  > div:nth-child(2) {
    justify-self: center;
  }

  /* Buttons on the right */
  > div:nth-child(3) {
    justify-self: end;
  }

  /* Mobile Responsive */
  @media (max-width: 768px) {
    grid-template-columns: auto 1fr auto;
    padding: 16px 20px;
    background: transparent;

    /* Menu button on left */
    > button:first-child {
      justify-self: start;
    }

    /* Logo next to menu */
    > img {
      justify-self: start;
      margin-left: 8px;
    }

    /* Get Started button on right */
    > div:last-child {
      justify-self: end;
    }
  }
`;

/**
 * Progressive blur container — renders a stack of absolutely-positioned
 * layers, each with an increasing `backdrop-filter: blur()` strength and a
 * gradient mask that confines its visible band. Layers overlap so the blur
 * transitions smoothly from a strong blur at the top of the header into no
 * blur a little below it. Inspired by:
 *   - https://kennethnym.com/blog/progressive-blur-in-css/
 *   - https://skiper-ui.com/v1/skiper41
 *
 * Sits behind all interactive header content (z-index: 0 here, while the
 * grid children have z-index: 1) and ignores pointer events. Fades in on
 * scroll through the parent `.is-scrolled` class.
 */
export const ProgressiveBlurContainer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 140px;
  pointer-events: none;
  user-select: none;
  z-index: 0;
  opacity: 0;
  transition: opacity 220ms ease;

  .is-scrolled & {
    opacity: 1;
  }

  > .blur-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  /* Layer 1 - heaviest blur at the very top of the header */
  > .blur-layer:nth-child(1) {
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 1) 0%,
      rgba(0, 0, 0, 1) 25%,
      rgba(0, 0, 0, 0) 37.5%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 1) 0%,
      rgba(0, 0, 0, 1) 25%,
      rgba(0, 0, 0, 0) 37.5%
    );
  }

  > .blur-layer:nth-child(2) {
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 12.5%,
      rgba(0, 0, 0, 1) 25%,
      rgba(0, 0, 0, 1) 37.5%,
      rgba(0, 0, 0, 0) 50%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 12.5%,
      rgba(0, 0, 0, 1) 25%,
      rgba(0, 0, 0, 1) 37.5%,
      rgba(0, 0, 0, 0) 50%
    );
  }

  > .blur-layer:nth-child(3) {
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 25%,
      rgba(0, 0, 0, 1) 37.5%,
      rgba(0, 0, 0, 1) 50%,
      rgba(0, 0, 0, 0) 62.5%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 25%,
      rgba(0, 0, 0, 1) 37.5%,
      rgba(0, 0, 0, 1) 50%,
      rgba(0, 0, 0, 0) 62.5%
    );
  }

  > .blur-layer:nth-child(4) {
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 37.5%,
      rgba(0, 0, 0, 1) 50%,
      rgba(0, 0, 0, 1) 62.5%,
      rgba(0, 0, 0, 0) 75%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 37.5%,
      rgba(0, 0, 0, 1) 50%,
      rgba(0, 0, 0, 1) 62.5%,
      rgba(0, 0, 0, 0) 75%
    );
  }

  > .blur-layer:nth-child(5) {
    backdrop-filter: blur(1px);
    -webkit-backdrop-filter: blur(1px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 50%,
      rgba(0, 0, 0, 1) 62.5%,
      rgba(0, 0, 0, 1) 75%,
      rgba(0, 0, 0, 0) 87.5%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 50%,
      rgba(0, 0, 0, 1) 62.5%,
      rgba(0, 0, 0, 1) 75%,
      rgba(0, 0, 0, 0) 87.5%
    );
  }

  /* Layer 6 - faintest blur at the bottom of the fade-out band */
  > .blur-layer:nth-child(6) {
    backdrop-filter: blur(0.5px);
    -webkit-backdrop-filter: blur(0.5px);
    -webkit-mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 62.5%,
      rgba(0, 0, 0, 1) 75%,
      rgba(0, 0, 0, 1) 87.5%,
      rgba(0, 0, 0, 0) 100%
    );
    mask-image: linear-gradient(
      to bottom,
      rgba(0, 0, 0, 0) 62.5%,
      rgba(0, 0, 0, 1) 75%,
      rgba(0, 0, 0, 1) 87.5%,
      rgba(0, 0, 0, 0) 100%
    );
  }

  /* Soft white wash over the blurred area to suppress edge banding
   * artifacts and lift contrast for the header content above. */
  > .gradient-overlay {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(
      to bottom,
      rgba(255, 255, 255, 0.55) 0%,
      rgba(255, 255, 255, 0.32) 40%,
      rgba(255, 255, 255, 0.12) 70%,
      rgba(255, 255, 255, 0) 100%
    );
  }

  @media (max-width: 768px) {
    height: 110px;
  }
`;

export const NavigationContainer = styled.div`
  display: flex;
  padding: 4px 6px;
  justify-content: center;
  align-items: center;
  gap: 2px;
  border-radius: var(--home-pill-radius);
  // border: var(--home-pill-border);
  background: var(--home-pill-bg);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: var(--home-pill-shadow);

  @media (max-width: 768px) {
    display: none;
  }
`;

export const NavigationItemContainer = styled.div`
  display: flex;
  padding: 8px 16px;
  justify-content: center;
  align-items: center;
  gap: 8px;
  border-radius: 28px;
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;

  color: var(--n0-text-primary);
  font-family: var(--font-family-base), var(--font-family-fallback);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.2px;

  &:hover {
    border-radius: 28px;
    border: 1px solid #323b45;
    background: #f7f9ff;
  }
`;

export const NavigationButton = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;

  > button {
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease,
      border-radius 0.2s ease;
  }

  @media (max-width: 768px) {
    gap: 0;

    /* Hide Log In button on mobile */
    button:first-child {
      display: none;
    }
  }
`;

export const MobileMenuOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1001;
  animation: fadeIn 0.3s ease;

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
`;

export const MobileMenuContainer = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 280px;
  height: 100vh;
  background: #fff;
  z-index: 1002;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  box-shadow: 2px 0 10px rgba(0, 0, 0, 0.1);
  animation: slideIn 0.3s ease;

  @keyframes slideIn {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(0);
    }
  }
`;
