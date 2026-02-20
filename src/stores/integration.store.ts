"use client";

import { create } from "zustand";

type Protocol = "HTTPS" | "SSH";

type IntegrationState = {
  githubConnected: boolean;
  repoUrl: string;
  protocol: Protocol;
  branch: string;
  connectedAccount: string;
  enableGithubSync: () => void;
  disconnectGithubSync: () => void;
  setProtocol: (protocol: Protocol) => void;
  setBranch: (branch: string) => void;
};

export const useIntegrationStore = create<IntegrationState>((set) => ({
  githubConnected: false,
  repoUrl: "https://github.com/kishan-test-vibecode/newtest.git",
  protocol: "HTTPS",
  branch: "Main",
  connectedAccount: "Tony_gitHub",
  enableGithubSync: () => set({ githubConnected: true }),
  disconnectGithubSync: () => set({ githubConnected: false }),
  setProtocol: (protocol) => set({ protocol }),
  setBranch: (branch) => set({ branch }),
}));
