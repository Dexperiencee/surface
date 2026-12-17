import { useStoreSettings } from '@/hooks/queries';
import { cn, formatCurrency } from '@/utils/helpers';

/**
 * Store-currency amount in tabular mono figures.
 *
 * When `cents` is negative the component applies a red signal colour and
 * renders the amount in parenthetical accounting style: `($12.50)`.
 * Pass `variant="default"` to suppress the colour and use a plain minus sign.
 */
export default function Money({
  cents,
  className,
  signed,
  variant = 'auto',
}: {
  cents: number;
  className?: string;
  /** Prefix positive amounts with '+'. */
  signed?: boolean;
  /**
   * - `'auto'` (default): negative amounts get red text + parenthetical style.
   * - `'default'`: no colour change; falls back to locale minus sign.
   */
  variant?: 'auto' | 'default';
}) {
  const currency = useStoreSettings().data?.currency ?? 'USD';
  const isNegative = cents < 0;
  const absText = formatCurrency(Math.abs(cents), currency);

  let display: string;
  if (isNegative && variant === 'auto') {
    display = `(${absText})`;
  } else if (isNegative) {
    display = `-${absText}`;
  } else {
    display = signed && cents > 0 ? `+${absText}` : absText;
  }

  return (
    <span
      className={cn(
        'figures',
        isNegative && variant === 'auto' && 'text-signal-error',
        className,
      )}
    >
      {display}
    </span>
  );
}
