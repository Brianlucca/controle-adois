"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";

type NotificationTone = "success" | "error" | "warning" | "info";
type ConfirmationTone = "danger" | "warning" | "primary";

export type AppNotification = {
  title: string;
  description?: string;
  tone?: NotificationTone;
  duration?: number;
};

export type AppConfirmation = {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmationTone;
  verification?: {
    expected: string;
    label: string;
    placeholder?: string;
  };
};

type ToastItem = AppNotification & { id: number };
type ConfirmationItem = AppConfirmation & {
  id: number;
  resolve: (confirmed: boolean) => void;
};

type AppFeedbackContextValue = {
  notify: (notification: AppNotification) => void;
  confirm: (confirmation: AppConfirmation) => Promise<boolean>;
};

const AppFeedbackContext = createContext<AppFeedbackContextValue | null>(null);

const NOTIFICATION_STYLE: Record<
  NotificationTone,
  { icon: typeof Info; iconClass: string; borderClass: string }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: "bg-[#e8f7ef] text-[#15815f]",
    borderClass: "border-[#cdebdc]",
  },
  error: {
    icon: XCircle,
    iconClass: "bg-[#fff0ed] text-[#c85145]",
    borderClass: "border-[#f1cbc5]",
  },
  warning: {
    icon: AlertTriangle,
    iconClass: "bg-[#fff6df] text-[#9b6a13]",
    borderClass: "border-[#f0dfb7]",
  },
  info: {
    icon: Info,
    iconClass: "bg-[#edf3ff] text-[#3767e8]",
    borderClass: "border-[#d5e1ff]",
  },
};

function FeedbackToast({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const tone = item.tone ?? "info";
  const style = NOTIFICATION_STYLE[tone];
  const Icon = style.icon;

  useEffect(() => {
    const timeout = window.setTimeout(
      () => onDismiss(item.id),
      item.duration ?? (tone === "error" ? 6500 : 4500),
    );
    return () => window.clearTimeout(timeout);
  }, [item.duration, item.id, onDismiss, tone]);

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl border bg-white p-3.5 shadow-[0_18px_55px_-24px_rgba(19,39,67,.42)] ${style.borderClass}`}
    >
      <span
        className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${style.iconClass}`}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-extrabold text-[#132743]">{item.title}</p>
        {item.description ? (
          <p className="mt-0.5 text-sm leading-5 text-[#66758b]">
            {item.description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Fechar notificação"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#7b8799] transition hover:bg-[#f1f4f8] hover:text-[#132743] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3767e8]/35"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function ConfirmationDialog({
  item,
  onResolve,
}: {
  item: ConfirmationItem;
  onResolve: (confirmed: boolean) => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [verificationValue, setVerificationValue] = useState("");
  const tone = item.tone ?? "primary";
  const needsVerification = Boolean(item.verification);
  const canConfirm =
    !item.verification || verificationValue === item.verification.expected;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTarget = item.verification ? inputRef.current : cancelRef.current;
    window.requestAnimationFrame(() => focusTarget?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onResolve(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [item.verification, onResolve]);

  const Icon = tone === "danger" ? ShieldAlert : AlertTriangle;
  const iconClass =
    tone === "danger"
      ? "bg-[#fff0ed] text-[#c85145]"
      : tone === "warning"
        ? "bg-[#fff6df] text-[#9b6a13]"
        : "bg-[#edf3ff] text-[#3767e8]";

  return (
    <div
      className="fixed inset-0 z-[250] flex items-end justify-center bg-[#132743]/45 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onResolve(false);
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-[460px] rounded-[26px] border border-white/70 bg-white p-5 shadow-[0_30px_90px_-32px_rgba(19,39,67,.58)] sm:p-6"
      >
        <div className="flex items-start gap-4">
          <span
            className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconClass}`}
          >
            <Icon size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id={titleId} className="text-lg font-extrabold text-[#132743]">
              {item.title}
            </h2>
            <p
              id={descriptionId}
              className="mt-1.5 text-sm leading-6 text-[#66758b]"
            >
              {item.description}
            </p>
          </div>
        </div>

        {item.verification ? (
          <div className="mt-5 rounded-2xl border border-[#e1e7ef] bg-[#f7f9fc] p-3.5">
            <label
              htmlFor={`${titleId}-verification`}
              className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#526176]"
            >
              {item.verification.label}
            </label>
            <input
              ref={inputRef}
              id={`${titleId}-verification`}
              value={verificationValue}
              onChange={(event) => setVerificationValue(event.target.value)}
              placeholder={item.verification.placeholder}
              autoComplete="off"
              className="mt-2 h-12 w-full rounded-xl border border-[#d8e0ea] bg-white px-3.5 text-sm font-semibold text-[#132743] outline-none transition placeholder:text-[#9aa6b7] focus:border-[#7695ef] focus:ring-4 focus:ring-[#3767e8]/10"
            />
            <p className="mt-2 text-xs leading-5 text-[#7b8799]">
              Digite exatamente: <strong className="text-[#526176]">{item.verification.expected}</strong>
            </p>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            ref={cancelRef}
            type="button"
            variant="outline"
            onClick={() => onResolve(false)}
            className="sm:min-w-28"
          >
            {item.cancelLabel ?? "Cancelar"}
          </Button>
          <Button
            type="button"
            variant={tone === "danger" ? "destructive" : "default"}
            disabled={needsVerification && !canConfirm}
            onClick={() => onResolve(true)}
            className="sm:min-w-28"
          >
            {item.confirmLabel ?? "Confirmar"}
          </Button>
        </div>
      </section>
    </div>
  );
}

export function AppFeedbackProvider({ children }: { children: ReactNode }) {
  const nextId = useRef(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmationQueue, setConfirmationQueue] = useState<
    ConfirmationItem[]
  >([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((notification: AppNotification) => {
    const id = ++nextId.current;
    setToasts((items) => [...items.slice(-3), { ...notification, id }]);
  }, []);

  const confirm = useCallback((confirmation: AppConfirmation) => {
    return new Promise<boolean>((resolve) => {
      const id = ++nextId.current;
      setConfirmationQueue((items) => [
        ...items,
        { ...confirmation, id, resolve },
      ]);
    });
  }, []);

  const resolveConfirmation = useCallback(
    (confirmed: boolean) => {
      const active = confirmationQueue[0];
      if (!active) return;
      active.resolve(confirmed);
      setConfirmationQueue((items) =>
        items[0]?.id === active.id
          ? items.slice(1)
          : items.filter((item) => item.id !== active.id),
      );
    },
    [confirmationQueue],
  );

  return (
    <AppFeedbackContext.Provider value={{ notify, confirm }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 top-3 z-[300] ml-auto flex max-w-[420px] flex-col gap-2.5 sm:inset-x-auto sm:right-5 sm:top-5 sm:w-[420px]"
      >
        {toasts.map((item) => (
          <FeedbackToast key={item.id} item={item} onDismiss={dismissToast} />
        ))}
      </div>
      {confirmationQueue[0] ? (
        <ConfirmationDialog
          key={confirmationQueue[0].id}
          item={confirmationQueue[0]}
          onResolve={resolveConfirmation}
        />
      ) : null}
    </AppFeedbackContext.Provider>
  );
}

export function useAppFeedback() {
  const context = useContext(AppFeedbackContext);
  if (!context) {
    throw new Error("useAppFeedback deve ser usado dentro de AppFeedbackProvider.");
  }
  return context;
}
