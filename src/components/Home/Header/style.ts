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
  transition:
    backdrop-filter 180ms ease,
    -webkit-backdrop-filter 180ms ease;

  &.is-scrolled {
    background: rgba(255, 255, 255, 0.01);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }

  &.is-scrolled::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% - 1px);
    height: 36px;
    pointer-events: none;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.16) 0%,
      rgba(255, 255, 255, 0.1) 28%,
      rgba(255, 255, 255, 0.05) 58%,
      rgba(255, 255, 255, 0) 100%
    );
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
  border-radius: 999px;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;

  color: var(--n0-text-primary);
  font-family: var(--font-family-base), var(--font-family-fallback);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.2px;

  &:hover {
    background: rgba(255, 255, 255, 0.85);
  }
`;

export const NavigationButton = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;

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
