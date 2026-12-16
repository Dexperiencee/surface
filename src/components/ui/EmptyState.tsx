import type { ReactNode } from 'react';
import Button from './Button';

/** Structured shorthand: EmptyState renders a primary Button automatically. */
export interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

export default function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  /** Pass `{ label, onClick }` for an auto-rendered primary CTA button (#426),
   *  or any ReactNode to render a fully custom element. */
  action?: EmptyStateAction | ReactNode;
}) {
  const actionNode =
    action && typeof action === 'object' && 'label' in action && 'onClick' in action
      ? <Button onClick={(action as EmptyStateAction).onClick}>{(action as EmptyStateAction).label}</Button>
      : action as ReactNode;

  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="mb-2 h-px w-16 border-t-2 border-dashed border-ink-line" aria-hidden />
      <p className="font-display text-lg font-bold">{title}</p>
      {children && <p className="max-w-sm text-sm text-ink-3">{children}</p>}
      {actionNode && <div className="mt-3">{actionNode}</div>}
    </div>
  );
}
