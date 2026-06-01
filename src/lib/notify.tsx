import { toast } from "sonner";
import { CheckCircle2, AlertTriangle, XCircle, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { MessageParams, msg } from "@/lib/constants/messages";

type Variant = "solid" | "ghost";
type ToastType = "success" | "warning" | "error";

interface NotifyOptions {
  variant?: Variant;
  duration?: number;
  description?: string;
}

type NotificationBehavior = {
  type: ToastType;
  variant: Variant;
  duration: number;
};

const NOTIFICATION_BEHAVIOR = {
  "auth.login.success": { type: "success", variant: "solid", duration: 3000 },
  "auth.logout.success": { type: "success", variant: "solid", duration: 3000 },
  "auth.signup.success.completeProfile": {
    type: "success",
    variant: "solid",
    duration: 3500,
  },
  "auth.signup.accountExists.completeProfile": {
    type: "success",
    variant: "solid",
    duration: 3500,
  },
  "auth.password.update.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "auth.profile.complete.warning": {
    type: "warning",
    variant: "solid",
    duration: 3500,
  },
  "account.profile.copyUrl.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "account.authenticator.enabled": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "account.phone.enabled": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "account.deleted.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "workspace.create.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "workspace.delete.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "project.create.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "project.build.start.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.history.restore.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "playground.history.snapshot.load.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.history.restore.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.multiselect.disabled": {
    type: "warning",
    variant: "solid",
    duration: 3000,
  },
  "playground.multiselect.submit.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.suggestion.projectId.missing": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.suggestion.disabled": {
    type: "warning",
    variant: "solid",
    duration: 3000,
  },
  "playground.suggestion.submit.failed": {
    type: "error",
    variant: "solid",
    duration: 3500,
  },
  "playground.preview.retry.inProgress": {
    type: "warning",
    variant: "solid",
    duration: 4000,
  },
  "playground.preview.updated.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "integration.open.configure.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "integration.authorization.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "people.role.update.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "people.invite.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "people.remove.one.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "share.remove.one.success": {
    type: "success",
    variant: "solid",
    duration: 3000,
  },
  "share.copyLink.failed": { type: "error", variant: "solid", duration: 3500 },
  "share.invite.success": { type: "success", variant: "solid", duration: 3000 },
  "generic.retry.error": { type: "error", variant: "solid", duration: 3500 },
} as const satisfies Record<string, NotificationBehavior>;

export type NotificationKey = keyof typeof NOTIFICATION_BEHAVIOR;

interface NotifyKeyOptions<K extends NotificationKey> {
  params?: MessageParams<K>;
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

  const hasDescription = Boolean(description);

  return (
    <div
      ref={ref}
      className="flex w-full items-center gap-3"
      style={{ minHeight: 0 }}
    >
      <div
        className={`flex min-w-0 flex-1 gap-2 ${
          hasDescription ? "items-start" : "items-center"
        }`}
      >
        <Icon
          data-icon
          className={`h-5 w-5 flex-shrink-0 ${hasDescription ? "mt-0.5" : ""}`}
        />
        <div className="min-w-0 flex-1">
          <div data-title className="break-words whitespace-normal leading-5">
            {message}
          </div>
          {description && (
            <p
              data-description
              className="mt-0.5 text-sm leading-5 opacity-90 break-words whitespace-normal"
            >
              {description}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close"
        className="ml-auto flex h-6 w-6 flex-shrink-0 items-center justify-center self-center rounded-sm opacity-80 transition-opacity hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

const showToast = (
  type: ToastType,
  message: string,
  options?: NotifyOptions,
) => {
  const variant = options?.variant ?? "solid";
  return toast.custom(
    (id) => (
      <ToastWrapper
        type={type}
        variant={variant}
        message={message}
        description={options?.description}
        onDismiss={() => toast?.dismiss?.(id)}
      />
    ),
    {
      duration: options?.duration ?? 3000,
    },
  );
};

export const notify = {
  success: (message: string, options?: NotifyOptions) =>
    showToast("success", message, options),
  warning: (message: string, options?: NotifyOptions) =>
    showToast("warning", message, options),
  error: (message: string, options?: NotifyOptions) =>
    showToast("error", message, options),
};

export function notifyKey<K extends NotificationKey>(
  key: K,
  options?: NotifyKeyOptions<K>,
) {
  const behavior = NOTIFICATION_BEHAVIOR[key];
  const message =
    options?.params === undefined
      ? msg(key as any)
      : msg(key as any, options.params as any);

  return showToast(behavior.type, message, {
    variant: options?.variant ?? behavior.variant,
    duration: options?.duration ?? behavior.duration,
    description: options?.description,
  });
}

export { NOTIFICATION_BEHAVIOR };
