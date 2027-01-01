import { ChevronDown, Loader2 } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ComponentType, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-ube-600 text-white hover:bg-primary-hover disabled:bg-ube-300",
  secondary: "bg-surface text-ink border border-line hover:border-ube-300 hover:bg-ube-50 disabled:text-subtle",
  ghost: "text-ube-700 hover:bg-ube-50 disabled:text-subtle",
  danger: "bg-surface text-bad border border-bad/40 hover:bg-bad-bg disabled:opacity-60",
};

export function Button({
  variant = "primary",
  loading = false,
  block = false,
  className = "",
  children,
  disabled,
  size = "md",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; block?: boolean; size?: "md" | "sm" }) {
  const sizing = size === "sm" ? "min-h-8 px-3 text-[13px]" : "min-h-9 px-3.5 text-[14px]";
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex ${sizing} items-center justify-center gap-1.5 rounded-lg font-semibold transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100 ${variants[variant]} ${block ? "w-full" : ""} ${className}`}
    >
      {loading && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={`inline-grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-[background-color,color,transform] duration-150 ease-out hover:bg-ube-50 hover:text-ube-700 active:scale-[0.94] ${className}`}
    >
      {children}
    </button>
  );
}

const fieldClass =
  "w-full rounded-lg border border-line bg-surface px-3 text-[14px] text-ink placeholder:text-subtle transition-colors duration-150 hover:border-ube-300 focus:border-ube-600 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ube-200";

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }>(
  function TextField({ label, hint, className = "", ...rest }, ref) {
    const id = useId();
    return (
      <div className={className}>
        <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-muted">
          {label}
        </label>
        <input ref={ref} id={id} {...rest} className={`${fieldClass} min-h-9`} />
        {hint && <p className="mt-1 text-[13px] text-subtle">{hint}</p>}
      </div>
    );
  },
);

/** A native select: the platform's own keyboard and screen-reader behaviour, at a 44px target. */
export function SelectField({
  label,
  className = "",
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-muted">
        {label}
      </label>
      <select id={id} {...rest} className={`${fieldClass} min-h-9 cursor-pointer`}>
        {children}
      </select>
    </div>
  );
}

export function TextArea({
  label,
  hint,
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-muted">
        {label}
      </label>
      <textarea id={id} {...rest} className={`${fieldClass} min-h-24 py-2.5 leading-relaxed`} />
      {hint && <p className="mt-1 text-[13px] text-subtle">{hint}</p>}
    </div>
  );
}

export function Banner({ tone = "bad", children }: { tone?: "bad" | "warn" | "ok" | "info"; children: ReactNode }) {
  const tones = {
    bad: "bg-bad-bg text-bad",
    warn: "bg-warn-bg text-warn",
    ok: "bg-ok-bg text-ok",
    info: "bg-ube-50 text-ube-800",
  };
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-[10px] px-3 py-2.5 text-[14px] leading-snug ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-surface ${className}`}>{children}</section>;
}

const foldTones = { subtle: "text-subtle", warn: "text-warn", ok: "text-ok", ube: "text-ube-700" };

/**
 * A card that is one closed row until it's tapped, so a screen reads as a short
 * list instead of a long scroll. `summary` says what's inside while it's closed.
 */
export function Fold({
  title,
  icon: Icon,
  summary,
  tone = "subtle",
  defaultOpen = false,
  children,
}: {
  title: string;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  summary?: ReactNode;
  tone?: keyof typeof foldTones;
  /** Read once: after that the user decides. */
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open] = useState(defaultOpen);
  return (
    // A named group, so folds and the plain details inside them don't turn each other's arrows.
    <details open={open} className="group/fold rounded-xl border border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 [&::-webkit-details-marker]:hidden">
        {Icon && <Icon aria-hidden className="size-4 shrink-0 text-ube-600" />}
        <h2 className="flex-1 text-[14px] leading-snug font-semibold">{title}</h2>
        {summary && <span className={`tabular max-w-[55%] truncate text-[13px] font-medium ${foldTones[tone]}`}>{summary}</span>}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-150 group-open/fold:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="border-t border-line">{children}</div>
    </details>
  );
}

/** Bottom action bar that stays put while the screen scrolls. */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-sm">{children}</div>
  );
}

/**
 * One screen of the panel. When a screen replaces the one the user was acting in,
 * the button they pressed is gone and focus would fall to the page: move it to
 * the new heading so keyboard and screen-reader users land where the content is (NFR-5).
 */
export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const target = ref.current?.querySelector<HTMLElement>("h1") ?? ref.current;
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.style.outline = "none";
    target.focus({ preventScroll: true });
  }, []);
  return (
    <main ref={ref} className={`screen-in flex flex-1 flex-col ${className}`}>
      {children}
    </main>
  );
}

export function ScreenHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-4 pt-5 pb-4">
      <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-balance">{title}</h1>
      {children && <p className="mt-1.5 text-[15px] text-muted text-pretty">{children}</p>}
    </div>
  );
}
