import { toast } from "sonner";
import { CheckCircle2, AlertTriangle, XCircle, X } from "lucide-react";
import { useEffect, useRef } from "react";

type Variant = "solid" | "ghost";
type ToastType = "success" | "warning" | "error";

interface NotifyOptions {
  variant?: Variant;
  duration?: number;
  description?: string;
}

const icons = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

function ToastWrapper({
  type,
  variant,
  message,
  description,
  onDismiss,
}: {
  type: ToastType;
  variant: Variant;
  message: string;
  description?: string;
  onDismiss: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const parent = element.closest("[data-sonner-toast]") as HTMLElement;
    if (parent) {
      parent.setAttribute("data-type", type);
      parent.setAttribute("data-variant", variant);
    }
  }, [type, variant]);

  const Icon = icons[type];

  return (
    <div className="flex items-center   gap-2 w-full" ref={ref}>
      <div className="flex gap-2 items-center w-4/5">
        <Icon data-icon className="w-5 h-5 flex-shrink-0" />
        <div className="flex-1">
          <div data-title>{message}</div>
          {description && (
            <p data-description className="text-sm opacity-90 ">
              {description}
            </p>
          )}
        </div>
      </div>

      <button
        onClick={onDismiss}
        data-close-button
        aria-label="Close"
        className="flex-shrink-0 fixed right-0 pr-2  "
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export const notify = {
  success: (message: string, options?: NotifyOptions) => {
    const variant = options?.variant ?? "solid";
    return toast.custom(
      (id) => (
        <ToastWrapper
          type="success"
          variant={variant}
          message={message}
          description={options?.description}
          onDismiss={() => toast?.dismiss?.(id)}
        />
      ),
      {
        duration: options?.duration ?? 3000,
      }
    );
  },

  warning: (message: string, options?: NotifyOptions) => {
    const variant = options?.variant ?? "solid";
    return toast.custom(
      (id) => (
        <ToastWrapper
          type="warning"
          variant={variant}
          message={message}
          description={options?.description}
          onDismiss={() => toast?.dismiss?.(id)}
        />
      ),
      {
        duration: options?.duration ?? 3000,
      }
    );
  },

  error: (message: string, options?: NotifyOptions) => {
    const variant = options?.variant ?? "solid";
    return toast.custom(
      (id) => (
        <ToastWrapper
          type="error"
          variant={variant}
          message={message}
          description={options?.description}
          onDismiss={() => toast?.dismiss?.(id)}
        />
      ),
      {
        duration: options?.duration ?? 3000,
      }
    );
  },
};
