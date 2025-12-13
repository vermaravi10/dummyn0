"use client";

import styled, { keyframes } from "styled-components";

interface FloatingCardProps {
  $position: {
    top?: string;
    left?: string;
    right?: string;
    bottom?: string;
  };
  $rotation: number;
  $size: {
    width: string;
    height: string;
  };
  $delay: number;
  $backgroundColor: string;
}

// Floating animation for desktop
const float = keyframes`
  0%, 100% {
    transform: rotate(var(--rotation)) translateY(0px) translateX(0px) scale(1);
  }
  25% {
    transform: rotate(var(--rotation)) translateY(-15px) translateX(5px) scale(1.02);
  }
  50% {
    transform: rotate(var(--rotation)) translateY(-8px) translateX(-5px) scale(1);
  }
  75% {
    transform: rotate(var(--rotation)) translateY(-20px) translateX(3px) scale(0.98);
  }
`;

// Floating animation for mobile (gentler)
const floatMobile = keyframes`
  0%, 100% {
    transform: rotate(var(--rotation)) translateY(0px) scale(1);
  }
  50% {
    transform: rotate(var(--rotation)) translateY(-10px) scale(1.01);
  }
`;

// Card shuffle animation - Framer Motion exact replication
const cardShuffle = keyframes`
  0% {
    opacity: 0;
    transform: translate(var(--center-offset-x), 50vh) rotate(0deg) scale(0.5);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) rotate(var(--rotation)) scale(1);
  }
`;

export const FloatingCardsContainer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  max-height: 100vh;
  pointer-events: none;
  z-index: 0;
  overflow: visible;

  &.desktop-cards {
    display: block;

    @media (max-width: 768px) {
      display: none;
    }
  }

  &.mobile-cards {
    display: none;

    @media (max-width: 768px) {
      display: block;
    }
  }
`;

const BaseCard = styled.div<FloatingCardProps>`
  position: absolute;
  width: ${(props) => props.$size.width};
  height: ${(props) => props.$size.height};
  top: ${(props) => props.$position.top};
  left: ${(props) => props.$position.left};
  right: ${(props) => props.$position.right};
  bottom: ${(props) => props.$position.bottom};

  background: ${(props) => props.$backgroundColor};
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08), 0 1px 8px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);

  --rotation: ${(props) => props.$rotation}deg;
  --center-offset-x: ${(props) => {
    if (props.$position.left) {
      // Extract the offset value from calc(50% - Xpx) or calc(50% - Xpx - Ypx)
      const match = props.$position.left.match(/50% - (\d+)px/);
      return match ? `${match[1]}px` : "0px";
    } else if (props.$position.right) {
      const match = props.$position.right.match(/50% - (\d+)px/);
      return match ? `-${match[1]}px` : "0px";
    }
    return "0px";
  }};
  transform: rotate(var(--rotation));
  transform-style: preserve-3d;
  perspective: 1000px;
  will-change: transform, opacity;

  animation: ${cardShuffle} 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)
    ${(props) => props.$delay}s both;

  transition: all 0.3s ease;

  .card-content {
    width: 100%;
    height: 100%;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: relative;
    overflow: hidden;
  }

  /* Subtle gradient overlay for depth */
  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: linear-gradient(
      135deg,
      rgba(255, 255, 255, 0.5) 0%,
      rgba(255, 255, 255, 0) 50%,
      rgba(0, 0, 0, 0.03) 100%
    );
    border-radius: 12px;
    pointer-events: none;
  }

  /* Common card element styles */
  .card-header {
    width: 60%;
    height: 18px;
    background: linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.08) 0%,
      rgba(0, 0, 0, 0.04) 100%
    );
    border-radius: 6px;
  }

  .card-line {
    width: 100%;
    height: 10px;
    background: linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.06) 0%,
      rgba(0, 0, 0, 0.03) 100%
    );
    border-radius: 4px;

    &.short {
      width: 65%;
    }

    &.medium {
      width: 80%;
    }
  }

  .card-image-placeholder {
    width: 100%;
    height: 60%;
    background: linear-gradient(
      135deg,
      rgba(0, 0, 0, 0.08) 0%,
      rgba(0, 0, 0, 0.03) 100%
    );
    border-radius: 8px;
  }

  .card-text-lines {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .card-code-lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    background: rgba(0, 0, 0, 0.02);
    border-radius: 6px;
  }

  .code-line {
    width: 100%;
    height: 8px;
    background: linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.1) 0%,
      rgba(0, 0, 0, 0.05) 100%
    );
    border-radius: 3px;

    &.short {
      width: 50%;
    }

    &.medium {
      width: 75%;
    }
  }

  .card-chart {
    flex: 1;
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.03) 0%,
      rgba(0, 0, 0, 0.08) 100%
    );
    border-radius: 6px;
    position: relative;

    &::after {
      content: "";
      position: absolute;
      bottom: 0;
      left: 10%;
      right: 10%;
      height: 50%;
      background: linear-gradient(to top, rgba(0, 0, 0, 0.1), transparent);
      border-radius: 4px;
    }
  }

  .card-stats {
    display: flex;
    gap: 8px;
  }

  .stat-item {
    flex: 1;
    height: 16px;
    background: linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.06) 0%,
      rgba(0, 0, 0, 0.03) 100%
    );
    border-radius: 4px;
  }

  .card-avatar {
    width: 40px;
    height: 40px;
    background: linear-gradient(
      135deg,
      rgba(0, 0, 0, 0.1) 0%,
      rgba(0, 0, 0, 0.05) 100%
    );
    border-radius: 50%;
  }

  .card-text-block {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
`;

export const FloatingCard = styled(BaseCard)`
  animation: ${cardShuffle} 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)
      ${(props) => props.$delay}s both,
    ${float} 8s ease-in-out ${(props) => props.$delay + 1.2}s infinite;

  &:hover {
    transform: rotate(var(--rotation)) scale(1.05);
    box-shadow: 0 15px 40px rgba(0, 0, 0, 0.12), 0 5px 15px rgba(0, 0, 0, 0.08),
      inset 0 1px 0 rgba(255, 255, 255, 0.8);
    z-index: 10;
  }

  @media (max-width: 1400px) {
    width: calc(${(props) => props.$size.width} * 0.9);
    height: calc(${(props) => props.$size.height} * 0.9);
  }

  @media (max-width: 1200px) {
    width: calc(${(props) => props.$size.width} * 0.8);
    height: calc(${(props) => props.$size.height} * 0.8);
  }

  @media (max-width: 1024px) {
    width: calc(${(props) => props.$size.width} * 0.7);
    height: calc(${(props) => props.$size.height} * 0.7);
  }

  @media (max-width: 900px) {
    width: calc(${(props) => props.$size.width} * 0.6);
    height: calc(${(props) => props.$size.height} * 0.6);
  }
`;

export const MobileFloatingCard = styled(BaseCard)`
  animation: ${cardShuffle} 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)
      ${(props) => props.$delay}s both,
    ${floatMobile} 6s ease-in-out ${(props) => props.$delay + 1.2}s infinite;

  opacity: 0.4;

  .card-content {
    padding: 10px;
    gap: 8px;
  }

  .card-header {
    height: 12px;
  }

  .card-line,
  .code-line {
    height: 6px;
  }

  .card-image-placeholder {
    height: 50%;
  }

  .card-avatar {
    width: 24px;
    height: 24px;
  }

  @media (max-width: 480px) {
    width: calc(${(props) => props.$size.width} * 0.85);
    height: calc(${(props) => props.$size.height} * 0.85);
  }
`;
