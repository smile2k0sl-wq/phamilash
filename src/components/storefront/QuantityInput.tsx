import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface QuantityInputProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  size?: 'sm' | 'md' | 'lg';
  decreaseLabel?: string;
  increaseLabel?: string;
  inputLabel?: string;
  className?: string;
}

const SIZES = {
  sm: { btn: 'h-7 w-7', input: 'h-7 w-12 text-xs', icon: 'h-3 w-3' },
  md: { btn: 'h-8 w-8', input: 'h-8 w-14 text-sm', icon: 'h-3.5 w-3.5' },
  lg: { btn: 'h-12 w-10', input: 'h-12 w-14 text-sm', icon: 'h-3.5 w-3.5' },
} as const;

export function QuantityInput({
  value,
  min = 1,
  max = 999,
  onChange,
  size = 'md',
  decreaseLabel = 'Decrease quantity',
  increaseLabel = 'Increase quantity',
  inputLabel = 'Quantity',
  className = '',
}: QuantityInputProps) {
  const [draft, setDraft] = useState(String(value));
  const s = SIZES[size];

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clamp = (n: number) => Math.max(min, Math.min(max, n));

  const commit = () => {
    const parsed = parseInt(draft, 10);
    const next = Number.isFinite(parsed) ? clamp(parsed) : value;
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <div className={`inline-flex items-center justify-between ${className}`}>
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={value <= min && min > 0}
        onClick={() => onChange(clamp(value - 1))}
        className={`${s.btn} inline-flex shrink-0 items-center justify-center hover:bg-[var(--color-surface-alt)] disabled:opacity-40`}
      >
        <Minus className={s.icon} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={inputLabel}
        value={draft}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          setDraft(digits);
          if (digits === '') return;
          const n = parseInt(digits, 10);
          if (n >= Math.max(1, min) && n <= max && n !== value) onChange(n);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
            e.currentTarget.blur();
          }
        }}
        className={`${s.input} min-w-0 text-center font-medium tabular-nums bg-transparent focus:outline-none`}
      />
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 1))}
        className={`${s.btn} inline-flex shrink-0 items-center justify-center hover:bg-[var(--color-surface-alt)] disabled:opacity-40`}
      >
        <Plus className={s.icon} />
      </button>
    </div>
  );
}

export default QuantityInput;
