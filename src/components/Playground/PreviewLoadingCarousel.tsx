"use client";

import { Button } from "@/components/ui/button";
import { notifyKey } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  Code2,
  Database,
  Globe,
  History,
  LayoutGrid,
  MousePointer2,
  Settings,
  Upload,
  AlertTriangle,
  ServerCrash,
  WifiOff,
  FileX2,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type CarouselSlideVariant = "feature" | "error";

export interface CarouselSlide {
  id: string;
  title: string;
  description: string;
  visual: ReactNode;
  variant?: CarouselSlideVariant;
}

interface PreviewLoadingCarouselProps {
  slides: CarouselSlide[];
  /** Active variant for the whole carousel — controls action label/colors */
  variant?: CarouselSlideVariant;
  /** Auto-advance interval in ms. Set to 0 to disable. */
  intervalMs?: number;
  /** Called when the primary action is pressed (Next / Connect with Team) */
  onAction?: () => void;
  /** Override action button label */
  actionLabel?: string;
  className?: string;
}

/**
 * Common card-carousel for the project preview panel.
 *
 * • While generation is running we cycle through the 8 feature slides every 5s
 *   (or whatever `intervalMs` is set to). The "Next" CTA also advances manually.
 * • When the preview fails we render a single error slide (variant="error")
 *   and swap the CTA for "Connect with Team".
 *
 * The same shell (canvas → title → description → footer with dots + CTA) is
 * used for both modes so the visual rhythm stays consistent. All visual
 * styling lives in `globals.scss` under the `.n0-preview-card*` namespace.
 */
export function PreviewLoadingCarousel({
  slides,
  variant = "feature",
  intervalMs = 10000,
  onAction,
  actionLabel,
  className,
}: PreviewLoadingCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [transitionFromIndex, setTransitionFromIndex] = useState<number | null>(
    null,
  );
  const [transitionDirection, setTransitionDirection] = useState<1 | -1>(1);
  const slideCount = slides.length;
  const timerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  // Clamp the active index in render rather than via an effect so the value
  // stays consistent when the slide set shrinks (e.g. feature → error).
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;

  const clearTransitionTimer = () => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
  };

  const goToIndex = (nextIndex: number, direction?: 1 | -1) => {
    if (slideCount <= 0) return;
    const normalizedNext = ((nextIndex % slideCount) + slideCount) % slideCount;
    if (normalizedNext === safeIndex) return;

    let resolvedDirection: 1 | -1 = direction ?? 1;
    if (!direction) {
      const diff = normalizedNext - safeIndex;
      if (Math.abs(diff) <= slideCount / 2) {
        resolvedDirection = diff >= 0 ? 1 : -1;
      } else {
        resolvedDirection = diff >= 0 ? -1 : 1;
      }
    }

    setTransitionDirection(resolvedDirection);
    setTransitionFromIndex(safeIndex);
    setActiveIndex(normalizedNext);
    clearTransitionTimer();
    transitionTimerRef.current = window.setTimeout(() => {
      setTransitionFromIndex(null);
      transitionTimerRef.current = null;
    }, 420);
  };

  // Auto-advance only when there is more than one slide and an interval is provided.
  useEffect(() => {
    if (slideCount <= 1 || intervalMs <= 0) return;
    timerRef.current = window.setInterval(() => {
      goToIndex(safeIndex + 1, 1);
    }, intervalMs);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [slideCount, intervalMs, safeIndex]);

  useEffect(() => {
    return () => clearTransitionTimer();
  }, []);

  const activeSlide = slides[safeIndex] ?? slides[0];

  const handleAction = () => {
    if (variant === "error") {
      notifyKey("playground.preview.retry.inProgress");
      onAction?.();
      return;
    }
    if (slideCount > 1) {
      goToIndex(safeIndex + 1, 1);
    }
    onAction?.();
  };

  const resolvedActionLabel =
    actionLabel ?? (variant === "error" ? "Retry" : "Next");

  return (
    <div className={cn("n0-preview-card", className)}>
      <div
        className={cn(
          "n0-preview-card__canvas",
          variant === "error" && "n0-preview-card__canvas--error",
        )}
      >
        {/* Slides are stacked and cross-faded so the card frame stays steady
            while the inner illustration changes. */}
        {slides?.map((slide, index) => (
          <div
            key={slide?.id}
            className={cn(
              "n0-preview-card__slide",
              index === safeIndex && "n0-preview-card__slide--active",
              transitionFromIndex === index &&
                transitionDirection === 1 &&
                "n0-preview-card__slide--exit-forward",
              transitionFromIndex === index &&
                transitionDirection === -1 &&
                "n0-preview-card__slide--exit-backward",
            )}
            aria-hidden={index !== safeIndex}
          >
            {slide.visual}
          </div>
        ))}
      </div>

      <div
        key={activeSlide?.id}
        className="n0-preview-card__body n0-preview-card__body--animated"
      >
        <h3 className="n0-preview-card__title">{activeSlide?.title}</h3>
        <p className="n0-preview-card__desc">{activeSlide?.description}</p>
      </div>

      <div className="n0-preview-card__footer">
        {variant === "feature" ? (
          <div
            className="n0-preview-dots"
            role="tablist"
            aria-label="Carousel pagination"
          >
            {slides?.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={index === safeIndex}
                aria-label={`Go to slide ${index + 1}`}
                onClick={() => goToIndex(index)}
                className={cn(
                  "n0-preview-dot",
                  index === safeIndex && "n0-preview-dot--active",
                )}
              />
            ))}
          </div>
        ) : (
          <span />
        )}

        <Button
          type="button"
          variant="default"
          size="default"
          onClick={handleAction}
        >
          {resolvedActionLabel}
        </Button>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*                              SLIDE FACTORIES                               */
/* ────────────────────────────────────────────────────────────────────────── */

/**
 * Returns the 8 onboarding-style slides shown while the backend preview is
 * being generated. Memoise at the call site (`useMemo`) so the array identity
 * is stable across renders and the carousel doesn't reset its index.
 */
export function buildFeatureSlides(): CarouselSlide[] {
  return [
    {
      id: "control-center",
      title: "Your Control Center",
      description:
        "Access Database, Code Mode, Visual Editor, Publish and Settings from one place. Everything you need lives inside your control panel.",
      visual: <ControlCenterVisual />,
    },
    {
      id: "database",
      title: "Database in One Click",
      description:
        "Open the Database tab to manage tables, edit records, and view schema instantly. AI sets it up — you stay in control.",
      visual: <DatabaseVisual />,
    },
    {
      id: "code-mode",
      title: "Switch to Code Anytime",
      description:
        "Need full control? Toggle to Code Mode and edit backend logic, APIs, or UI structure directly.",
      visual: <CodeModeVisual />,
    },
    {
      id: "visual-edit",
      title: "Prefer Visual Editing?",
      description:
        "Use Visual Edit mode to tweak layouts, spacing, text, and components — no coding required.",
      visual: <VisualEditVisual />,
    },
    {
      id: "publish",
      title: "Go Live in Seconds",
      description:
        "When you're ready, hit Publish. Hosting, scaling, and backend wiring are handled automatically.",
      visual: <PublishVisual />,
    },
    {
      id: "domain",
      title: "Connect Your Domain",
      description:
        "Use a free subdomain instantly or connect your custom domain from Settings.",
      visual: <DomainVisual />,
    },
    {
      id: "attachments",
      title: "Add Attachments",
      description:
        "Upload design files, PDFs, API docs, or screenshots to guide the AI with better context.",
      visual: <AttachmentsVisual />,
    },
    {
      id: "version-history",
      title: "Safe to Experiment",
      description:
        "Every version is saved. Roll back anytime and explore without fear.",
      visual: <VersionHistoryVisual />,
    },
  ];
}

/**
 * Error slides shown when generation/preview fails. Matched 1:1 to the
 * design set; today we only surface the "backend" card per product spec but
 * other slides remain available so we can pick one based on the error type
 * later (e.g. network timeouts → "network").
 */
export type PreviewErrorKind = "backend" | "network" | "preview" | "file-size";

export function buildErrorSlide(
  _kind: PreviewErrorKind = "backend",
): CarouselSlide {
  return {
    id: "err-preview",
    variant: "error",
    title: "Preview Failed to Load",
    description:
      "Something prevented the preview from rendering. Click Retry Preview to resolve transient issues. If it persists, try editing your prompt to simplify it or remove large attachments. Check View Logs for details.",
    visual: <PreviewErrorVisual />,
  };
}

/* ────────────────────────────────────────────────────────────────────────── */
/*                             FEATURE VISUALS                                */
/* ────────────────────────────────────────────────────────────────────────── */

function ControlCenterVisual() {
  return (
    <div className="n0-vis-control">
      <div className="n0-vis-control__toolbar">
        <span className="n0-vis-control__pill n0-vis-control__pill--active">
          <LayoutGrid className="n0-vis-icon" />
        </span>
        <span className="n0-vis-control__pill">
          <Database className="n0-vis-icon" />
        </span>
        <span className="n0-vis-control__pill">
          <Code2 className="n0-vis-icon" />
        </span>
        <span className="n0-vis-control__pill">
          <MousePointer2 className="n0-vis-icon" />
        </span>
      </div>
      <span className="n0-vis-control__label">Dashboard View</span>
    </div>
  );
}

function DatabaseVisual() {
  return (
    <div className="n0-vis-card">
      <div className="n0-vis-card__head">
        <Database className="n0-vis-icon n0-vis-icon--lg" />
        <span className="n0-vis-card__title">Database</span>
      </div>
      <div className="n0-vis-card__divider" />
      <div className="n0-vis-rows">
        {[0, 1, 2].map((i) => (
          <div className="n0-vis-row" key={i}>
            <span className="n0-vis-row__bullet" />
            <span className="n0-vis-row__bar" />
          </div>
        ))}
      </div>
    </div>
  );
}

function CodeModeVisual() {
  return (
    <div className="n0-vis-card n0-vis-card--code">
      <div className="n0-vis-code__toggle">
        <span className="n0-vis-code__toggle-dot" />
        <span>Code</span>
      </div>
      <ol className="n0-vis-code__rows">
        <li>
          <span className="n0-vis-code__num">1</span>
          <span className="n0-vis-code__bar n0-vis-code__bar--blue" />
          <span className="n0-vis-code__bar n0-vis-code__bar--rust" />
        </li>
        <li>
          <span className="n0-vis-code__num">2</span>
          <span className="n0-vis-code__bar n0-vis-code__bar--olive" />
        </li>
        <li>
          <span className="n0-vis-code__num">3</span>
          <span className="n0-vis-code__bar n0-vis-code__bar--blue" />
          <span className="n0-vis-code__bar n0-vis-code__bar--sky" />
        </li>
      </ol>
      <Code2 className="n0-vis-code__glyph" />
    </div>
  );
}

function VisualEditVisual() {
  return (
    <div className="n0-vis-visual-edit">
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
  );
}

function PublishVisual() {
  return (
    <div className="n0-vis-publish">
      <div className="n0-vis-publish__btn">Publish</div>
      <div className="n0-vis-publish__chips">
        <span className="n0-vis-publish__chip">
          <span className="n0-vis-publish__dot" />
          Ready
        </span>
        <span className="n0-vis-publish__chip">
          <Globe className="n0-vis-icon" />
          Live
        </span>
      </div>
    </div>
  );
}

function DomainVisual() {
  return (
    <div className="n0-vis-card n0-vis-card--domain">
      <div className="n0-vis-domain__head">
        <Settings className="n0-vis-icon n0-vis-icon--lg" />
        <span className="n0-vis-card__title">Domain Settings</span>
      </div>
      <div className="n0-vis-card__divider" />
      <div className="n0-vis-domain__row n0-vis-domain__row--filled">
        <Globe className="n0-vis-icon" />
        <div className="n0-vis-domain__col">
          <span className="n0-vis-domain__label">Free Subdomain</span>
          <span className="n0-vis-domain__sub">myapp.n0.dev.com</span>
        </div>
      </div>
      <div className="n0-vis-domain__row n0-vis-domain__row--outline">
        + Connect Custom Domain
      </div>
    </div>
  );
}

function AttachmentsVisual() {
  return (
    <div className="n0-vis-attach">
      <div className="n0-vis-attach__chips">
        <span className="n0-vis-attach__chip">PDF</span>
        <span className="n0-vis-attach__chip">PNG</span>
        <span className="n0-vis-attach__chip">DOC</span>
      </div>
      <div className="n0-vis-attach__upload">
        <Upload className="n0-vis-attach__icon" />
        <span className="n0-vis-attach__title">Upload Files</span>
        <span className="n0-vis-attach__hint">Drag &amp; drop or click</span>
      </div>
    </div>
  );
}

function VersionHistoryVisual() {
  const items = [
    { label: "Current Version", time: "2 minutes ago", active: true },
    { label: "Previous Save", time: "15 minutes ago" },
    { label: "Initial Version", time: "1 hour ago" },
  ];
  return (
    <div className="n0-vis-card n0-vis-card--history">
      <div className="n0-vis-history__head">
        <History className="n0-vis-icon n0-vis-icon--lg" />
        <span className="n0-vis-card__title">Version History</span>
      </div>
      <div className="n0-vis-card__divider" />
      <ul className="n0-vis-history__list">
        {items?.map((item, idx) => (
          <li
            key={item?.label}
            className={cn(
              "n0-vis-history__item",
              item?.active && "n0-vis-history__item--active",
              idx === items?.length - 1 && "n0-vis-history__item--last",
            )}
          >
            <span className="n0-vis-history__dot" />
            <div className="n0-vis-history__col">
              <span className="n0-vis-history__label">{item?.label}</span>
              <span className="n0-vis-history__time">{item?.time}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*                              ERROR VISUALS                                 */
/* ────────────────────────────────────────────────────────────────────────── */

function BackendErrorVisual() {
  return (
    <div className="n0-vis-error-card">
      <div className="n0-vis-error-card__halo">
        <ServerCrash className="n0-vis-error-card__glyph" />
      </div>
      <div className="n0-vis-error-card__title">Backend Unavailable</div>
      <div className="n0-vis-error-card__sub">Worker crashed</div>
      <div className="n0-vis-error-card__codes">
        <span className="n0-vis-error-card__code">500</span>
        <span className="n0-vis-error-card__code">503</span>
      </div>
    </div>
  );
}

function NetworkErrorVisual() {
  return (
    <div className="n0-vis-error-plain">
      <div className="n0-vis-error-plain__glyph-wrap">
        <WifiOff className="n0-vis-error-plain__glyph" />
        <span className="n0-vis-error-plain__warning">
          <AlertTriangle className="n0-vis-icon" />
        </span>
      </div>
      <span className="n0-vis-error-plain__chip">Connection Timeout</span>
    </div>
  );
}

function PreviewErrorVisual() {
  return (
    <div className="n0-vis-error-preview">
      <div className="n0-vis-error-preview__monitor">
        <div className="n0-vis-error-preview__screen" />
        <div className="n0-vis-error-preview__stand" />
      </div>
      <span className="n0-vis-error-preview__warning">
        <span className="n0-vis-error-preview__warning-inner">
          <AlertTriangle className="h-8 w-8" />
        </span>
      </span>
    </div>
  );
}

function FileSizeErrorVisual() {
  return (
    <div className="n0-vis-error-card n0-vis-error-card--bordered">
      <FileX2 className="n0-vis-error-card__glyph n0-vis-error-card__glyph--lg" />
      <div className="n0-vis-error-card__title">File Too Large</div>
      <div className="n0-vis-error-card__sub">Max: 10MB</div>
      <div className="n0-vis-error-card__progress">
        <span className="n0-vis-error-card__progress-fill" />
      </div>
    </div>
  );
}
