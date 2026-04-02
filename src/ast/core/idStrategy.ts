import { createHash } from "crypto";

export function generateDeterministicId(
  type: string,
  start: number | null | undefined,
  end: number | null | undefined,
  parentType?: string
) {
  const raw = `${type}_${start}_${end}_${parentType || ""}`;

  return createHash("sha256")
    .update(raw)
    .digest("hex")
    .slice(0, 12);
}
