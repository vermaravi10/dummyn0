"use client";

import styled, { keyframes } from "styled-components";

// Simple elegant fade-in
const fadeIn = keyframes`
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
`;

export const CustomHeroSection = styled.section`
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  min-height: 100vh;
  padding-top: 100px;
  padding-bottom: 2rem;
  box-sizing: border-box;
  position: relative;
  z-index: 10;
  pointer-events: none;

  /* Make children interactive */
  > * {
    pointer-events: auto;
  }

  /* Simple fade-in after cards load */
  opacity: 0;
  animation: ${fadeIn} 0.8s ease-in 1s forwards;

  @media (max-width: 768px) {
    padding-top: 80px;
    padding-left: 16px;
    padding-right: 16px;
    min-height: calc(100vh - 60px);
  }
`;
