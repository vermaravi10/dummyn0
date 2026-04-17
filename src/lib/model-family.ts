/** User-selectable model identifiers sent as `model_family` and `requested_model` (case-sensitive). */
export const MODEL_FAMILY_VALUES = ["gpt", "gemini", "claude"] as const;

export type ModelFamily = (typeof MODEL_FAMILY_VALUES)[number];

export const DEFAULT_MODEL_FAMILY: ModelFamily = "gemini";

export function isModelFamily(value: string): value is ModelFamily {
  return (MODEL_FAMILY_VALUES as readonly string[]).includes(value);
}
