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
    background: rgba(255, 255, 255, 0.98);
    backdrop-filter: blur(10px);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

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
  padding: 4px 8px;
  justify-content: center;
  align-items: center;
  border-radius: 8px;
  border: 1px solid #fff;
  background: #fff;
  box-shadow: 0 4px 4px 0 #fff inset;

  @media (max-width: 768px) {
    display: none;
  }
`;

export const NavigationItemContainer = styled.div`
  display: flex;
  padding: 6px 12px;
  justify-content: center;
  align-items: center;
  gap: 8px;
  border-radius: 99px;

  // typography
  color: var(--Text-Black, #192028);

  /* Body-Regular */
  font-family: Geist;
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  line-height: normal;
  letter-spacing: -0.56px;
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
