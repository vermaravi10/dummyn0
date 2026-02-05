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
  justify-content: flex-start;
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
  margin-top: 15vh;

  /* Simple fade-in after cards load */
  opacity: 0;
  animation: ${fadeIn} 0.8s ease-in 1s forwards;

 /* &.with-history {
    justify-content: flex-start;
    min-height: 100vh;
    padding-top: 188px;
    padding-bottom: 0px;
  } */

  @media (max-width: 768px) {
    padding-top: 80px;
    padding-left: 16px;
    padding-right: 16px;
    min-height: calc(100vh - 60px);

    &.with-history {
      padding-top: 100px;
    }
  }
`;
