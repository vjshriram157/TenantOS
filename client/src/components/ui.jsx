import { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, Trash2, X } from 'lucide-react';
import { STATUS_LABELS } from '../lib/tasks';

export function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 font-semibold">
        {label}
        {hint && <span className="text-sm font-medium text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <span className="relative block">
      <input {...props} type={visible ? 'text' : 'password'} className="field pr-12" />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-lg text-muted hover:text-ink"
      >
        <Icon className="h-5 w-5" />
      </button>
    </span>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg border-[1.5px] border-danger px-4 py-3 font-medium text-danger">
      {children}
    </p>
  );
}

// A small window that is dark, half lit or fully lit.
export function StatusMark({ status }) {
  const fill = { todo: 0, 'in-progress': 50, completed: 100 }[status] ?? 0;
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-3 shrink-0 rounded-t-full rounded-b-[2px] border-[1.5px] border-brand-text"
      style={{ background: `linear-gradient(to top, var(--brand-text) ${fill}%, transparent ${fill}%)` }}
    />
  );
}

export function StatusLabel({ status }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <StatusMark status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Dialog({ open, title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-ink sm:p-8"
    >
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 id={titleId} className="heading text-2xl">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

// This cannot be undone, so it takes a second click.
export function DeleteButton({ name, onDelete, verb = 'Delete' }) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={`${verb} ${name}`}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-danger"
      >
        <Trash2 className="h-[1.125rem] w-[1.125rem]" />
      </button>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <button
        type="button"
        autoFocus
        onClick={onDelete}
        aria-label={`Confirm ${verb.toLowerCase()} ${name}`}
        className="h-10 rounded-lg px-2 font-semibold text-danger hover:underline"
      >
        {verb}
      </button>
      <button
        type="button"
        onClick={() => setAsking(false)}
        className="h-10 rounded-lg px-2 font-semibold text-muted hover:underline"
      >
        Keep
      </button>
    </span>
  );
}
