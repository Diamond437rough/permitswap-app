import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  dropToast,
  pushToast,
  toastLifetime,
  type Toast,
  type ToastInput,
} from "../lib/toasts";
import { ArrowIcon } from "./Icons";

type Notify = (toast: ToastInput) => void;

const ToastContext = createContext<Notify>(() => undefined);

export function useToast(): Notify {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  // track paused state so timers can check it
  const paused = useRef(false);

  const dismiss = useCallback(
    (id: number) => setToasts((list) => dropToast(list, id)),
    [],
  );

  const notify = useCallback<Notify>(
    (input) => {
      const id = next.current++;
      setToasts((list) => pushToast(list, { ...input, id }));
      const lifetime = toastLifetime(input.tone);
      // use an interval so we can skip ticks while paused
      let elapsed = 0;
      const TICK = 200;
      const timer = window.setInterval(() => {
        if (!paused.current) elapsed += TICK;
        if (elapsed >= lifetime) {
          window.clearInterval(timer);
          dismiss(id);
        }
      }, TICK);
    },
    [dismiss],
  );

  const value = useMemo(() => notify, [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastStack toasts={toasts} dismiss={dismiss} paused={paused} />
    </ToastContext.Provider>
  );
}

function ToastStack({
  toasts,
  dismiss,
  paused,
}: {
  toasts: Toast[];
  dismiss: (id: number) => void;
  paused: React.MutableRefObject<boolean>;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // dismiss the most recently added toast (last in list)
        setVisualPaused(false);
        paused.current = false;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [paused]);

  const [visualPaused, setVisualPaused] = useState(false);

  // separate Escape handler that dismisses the top toast
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // dismiss last toast in stack
      setToastsRef.current?.();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // store a ref to the dismiss-last function so the effect above can call it
  const setToastsRef = useRef<(() => void) | null>(null);
  setToastsRef.current = () => {
    // find the last toast id by reading toasts length
    if (toasts.length > 0) dismiss(toasts[toasts.length - 1]!.id);
  };

  return (
    <div
      className="toast-stack"
      aria-live="polite"
      data-paused={visualPaused ? "true" : undefined}
      onMouseEnter={() => {
        paused.current = true;
        setVisualPaused(true);
      }}
      onMouseLeave={() => {
        paused.current = false;
        setVisualPaused(false);
      }}
    >
      {toasts.map((toast) => (
        <div
          className={`toast ${toast.tone}`}
          key={toast.id}
          role={toast.tone === "error" ? "alert" : "status"}
        >
          <div className="toast-body">
            <strong>{toast.title}</strong>
            {toast.detail && <span>{toast.detail}</span>}
            {toast.links && (
              <span className="toast-links">
                {toast.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label} <ArrowIcon size={13} />
                  </a>
                ))}
              </span>
            )}
          </div>
          <button
            className="toast-close"
            aria-label="Dismiss"
            onClick={() => dismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
