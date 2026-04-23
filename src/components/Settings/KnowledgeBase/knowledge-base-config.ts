import type { KnowledgeGuideItem } from "./KnowledgeContent";

export const KNOWLEDGE_MAX_WORDS = 10000;

export const WORKSPACE_KNOWLEDGE_TITLE = "Workspace Knowledge";
export const PROJECT_KNOWLEDGE_TITLE = "Project Knowledge";

export const WORKSPACE_KNOWLEDGE_INTRO =
  "Set shared rules and preferences that apply to every project in this workspace.";

export const PROJECT_KNOWLEDGE_INTRO =
  "Help the AI understand this specific project. Describe what your app does, its domain, and any project-specific rules.";

export const WORKSPACE_KNOWLEDGE_TOOLTIP =
  "Shared rules that apply to every project in your workspace (like your team’s playbook).";

export const PROJECT_KNOWLEDGE_TOOLTIP =
  "Project-specific rules for this project only (purpose, scope, and implementation guidance).";

export const PROJECT_KNOWLEDGE_GUIDE_ITEMS: readonly KnowledgeGuideItem[] = [
  {
    title: "Describe App's Purpose",
    description: "Tell the AI what this app does and who will use it.",
  },
  {
    title: "Define Technical Foundation",
    description: "Timezone: EST for all displayed dates.",
  },
  {
    title: "Setup Rules & Guidelines",
    description: "Deletion requires confirmation modal + Soft-delete only.",
  },
  {
    title: "Do's and Don'ts",
    description: "Show 'No Data yet' empty states, instead of tables with blank rows.",
  },
] as const;

export const WORKSPACE_KNOWLEDGE_GUIDE_ITEMS: readonly KnowledgeGuideItem[] = [
  {
    title: "Coding Rules",
    description: "Use TypeScript strict mode in all projects.",
  },
  {
    title: "Design + UX Expectations",
    description: "Build it like Google design's dashboards.",
  },
  {
    title: "Behavioural Rules: Tone & Language",
    description: "All UI copy in English (US), professional tone, no slang.",
  },
  {
    title: "Do's and Don'ts",
    description: "Don't only build for Desktop, create responsive website.",
  },
] as const;

// Backward-compat alias while migrating old imports.
export const KNOWLEDGE_GUIDE_ITEMS = PROJECT_KNOWLEDGE_GUIDE_ITEMS;
