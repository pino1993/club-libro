import type { InputHTMLAttributes } from 'react'

export function Input({ label, className = '', id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const inputId = id ?? props.name
  return (
    <label htmlFor={inputId} className="flex flex-col gap-1.5 text-sm font-medium text-ink">
      {label}
      <input
        id={inputId}
        className={`min-h-11 rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-ink-muted/70 focus:border-wine focus:outline-none focus:ring-2 focus:ring-wine/20 ${className}`}
        {...props}
      />
    </label>
  )
}
