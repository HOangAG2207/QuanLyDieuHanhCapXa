import type { ReactNode } from 'react'

export type BadgeColor =
  | 'emerald'
  | 'blue'
  | 'sky'
  | 'indigo'
  | 'purple'
  | 'amber'
  | 'orange'
  | 'red'
  | 'slate'

type BadgeProps = {
  color?: BadgeColor
  dot?: boolean
  children: ReactNode
  className?: string
}

const COLOR_CLASSES: Record<BadgeColor, { badge: string; dot: string }> = {
  emerald: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
  },
  blue: {
    badge: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    dot: 'bg-blue-500',
  },
  sky: {
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    dot: 'bg-sky-500',
  },
  indigo: {
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    dot: 'bg-indigo-500',
  },
  purple: {
    badge: 'bg-purple-50 text-purple-700 ring-purple-600/20',
    dot: 'bg-purple-500',
  },
  amber: {
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    dot: 'bg-amber-500',
  },
  orange: {
    badge: 'bg-orange-50 text-orange-700 ring-orange-600/20',
    dot: 'bg-orange-500',
  },
  red: {
    badge: 'bg-red-50 text-red-700 ring-red-600/20',
    dot: 'bg-red-500',
  },
  slate: {
    badge: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    dot: 'bg-slate-400',
  },
}

export function Badge({ color = 'slate', dot = false, children, className = '' }: BadgeProps) {
  const styles = COLOR_CLASSES[color]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ring-1 ring-inset ${styles.badge} ${className}`}
    >
      {dot ? <span className={`size-1.5 shrink-0 rounded-full ${styles.dot}`} /> : null}
      {children}
    </span>
  )
}
