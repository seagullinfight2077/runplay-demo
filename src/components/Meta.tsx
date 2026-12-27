/**
 * Monochrome micro-typography shared by every surface: a crisp uppercase source
 * label with a graphite dot, and quiet tabular heat metadata (no fire badges).
 */
export function SourceLabel({ source, className = '' }: { source: string; className?: string }) {
  return (
    <span className={`meta-label inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#8E8E93]" aria-hidden="true" />
      <span className="truncate">{source}</span>
    </span>
  )
}

export function HeatMeta({ score, label, className = '' }: { score: number; label: string; className?: string }) {
  return (
    <span className={`font-mono text-[11px] tabular-nums text-meta ${className}`}>
      {label} {score.toFixed(1)}
    </span>
  )
}
