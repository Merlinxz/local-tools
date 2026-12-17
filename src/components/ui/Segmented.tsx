import { cn } from '@/lib/cn'

/** Small tab-like switch for picking one mode, e.g. Encode / Decode. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div role="radiogroup" className={cn('inline-flex rounded-lg border bg-subtle p-0.5', className)}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'h-8 cursor-pointer rounded-md px-3 text-xs font-medium transition',
            value === opt.value ? 'bg-card text-fg shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
