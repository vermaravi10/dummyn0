"use client";

import { useEffect, useMemo, useReducer } from "react";
import { MousePointer2 } from "lucide-react";

import { usePlaygroundStore } from "@/stores/playground-store";
import {
  buildErrorSlide,
  buildFeatureSlides,
  PreviewLoadingCarousel,
  type PreviewErrorKind,
} from "./PreviewLoadingCarousel";

interface BuildingPreviewModalProps {
  status: "idle" | "booting" | "installing" | "starting" | "ready" | "error";
  /**
   * Accepted for backwards-compatibility with existing call sites but no
   * longer drives the rendered state — the assistant streams during intent
   * clarification too, so we now infer "generation started" from progress
   * instances + preview status (see component body).
   */
  isStreaming?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Optional: force a specific error illustration. Defaults to "backend". */
  errorKind?: PreviewErrorKind;
  /** Called when the user clicks "Connect with Team" on the error card. */
  onConnectWithTeam?: () => void;
}

/**
 * Orchestrates the three preview-panel placeholder states for the project
 * route:
 *
 *   1. Pre-generation (intent clarification, idle, fresh-load)
 *      → no progress instances yet, preview status === "idle", no error.
 *      Important: `isStreaming` alone is NOT enough to leave this state — the
 *      assistant streams during clarification Q&A too. We only consider
 *      generation "started" once we've seen a progress instance from the
 *      backend or the preview status moves off "idle".
 *      Shows the centered "AI will create your app here.." card.
 *
 *   2. Generating
 *      → active progress exists (pending/in_progress) OR
 *        status ∈ {booting, installing, starting}
 *      Shows the 8-slide auto-cycling carousel of product highlights so the
 *      user has something to read while the backend builds and deploys.
 *
 *   3. Error
 *      → status === "error" || error
 *      Shows a single error slide (today: backend service issue) with a
 *      "Connect with Team" CTA.
 *
 *   4. Preview ready
 *      → handled outside this component (an iframe takes over).
 *
 * Note: progress instances are persisted in session storage. We intentionally
 * do NOT use `progressInstances.length > 0` because historical completed runs
 * would incorrectly force the carousel on a fresh page entry.
 */
export function BuildingPreviewModal({
  status,
  error = null,
  onRetry,
  errorKind = "backend",
  onConnectWithTeam,
}: BuildingPreviewModalProps) {
  const [hasGenerationStartedOnce, markGenerationStarted] = useReducer(
    () => true,
    false,
  );

  const hasActiveGenerationProgress = usePlaygroundStore((state) => {
    const currentBaseline = state.currentProgressBaseline;
    const activeStatuses = new Set(["pending", "in_progress"]);

    // Prefer the current baseline if available.
    const currentInstance = state.progressInstances.find(
      (instance) => instance.baselineTimestamp === currentBaseline,
    );
    if (currentInstance) {
      return currentInstance.steps.some((step) =>
        activeStatuses.has(step.status),
      );
    }

    // Fallback: if baseline is not set yet, look for any in-flight instance.
    return state.progressInstances.some((instance) =>
      instance.steps.some((step) => activeStatuses.has(step.status)),
    );
  });

  const isErrorState = status === "error" || Boolean(error);
  const hasGenerationStartedSignal =
    hasActiveGenerationProgress ||
    status === "booting" ||
    status === "installing" ||
    status === "starting";
  const hasGenerationStarted =
    hasGenerationStartedOnce || hasGenerationStartedSignal;

  useEffect(() => {
    if (hasGenerationStartedSignal) {
      markGenerationStarted();
    }
  }, [hasGenerationStartedSignal]);

  const featureSlides = useMemo(() => buildFeatureSlides(), []);
  const errorSlide = useMemo(() => buildErrorSlide(errorKind), [errorKind]);

  if (isErrorState) {
    return (
      <div className="n0-preview-modal-root">
        <PreviewLoadingCarousel
          slides={[errorSlide]}
          variant="error"
          intervalMs={0}
          onAction={onConnectWithTeam ?? onRetry}
        />
      </div>
    );
  }

  if (!hasGenerationStarted) {
    return <PreGenerationCard />;
  }

  return (
    <div className="n0-preview-modal-root">
      <PreviewLoadingCarousel
        slides={featureSlides}
        variant="feature"
        intervalMs={5000}
      />
    </div>
  );
}

/**
 * Static visualisation shown before generation begins. Mirrors the design
 * supplied by the team: title, subtitle, and a small stylised editor card
 * with a cursor toolbar and a blue-bordered surface containing a search bar.
 */
function PreGenerationCard() {
  return (
    <div className="n0-preview-modal-root n0-preview-modal-root--pre-gen">
      <div className="n0-preview-pregen">
        <h3 className="n0-preview-pregen__title">
          AI will create your app here..
        </h3>
        <p className="n0-preview-pregen__sub">
          Build your unique website or app right here.
        </p>

        <div className="n0-preview-pregen__card" aria-hidden>
          <div className="n0-preview-pregen__surface flex items-center justify-center justify-center">
            <div className="n0-vis-visual-edit p-8">
              <div className="n0-vis-visual-edit__floater">
                <span className="n0-vis-visual-edit__floater-active">
                  <MousePointer2 className="n0-vis-icon" />
                </span>
                <span className="n0-vis-visual-edit__floater-pill" />
                <span className="n0-vis-visual-edit__floater-pill" />
              </div>
              <div className="n0-vis-visual-edit__frame">
                <div className="n0-vis-visual-edit__searchbar">
                  <span className="n0-vis-visual-edit__search-line" />
                </div>
                <MousePointer2 className="n0-vis-visual-edit__cursor" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
