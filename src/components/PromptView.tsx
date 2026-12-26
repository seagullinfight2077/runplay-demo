import { splitPrompt } from '../data'

/** Renders a prompt template with live, soft-blue highlighted parameter pills. */
export function PromptView({ template, vars }: { template: string; vars: Record<string, string> }) {
  return (
    <>
      {splitPrompt(template).map((part, i) => {
        const m = part.match(/^\{\{(.+)\}\}$/)
        if (!m) return <span key={i}>{part}</span>
        const val = vars[m[1]]
        const empty = !val || !val.trim()
        return (
          <span
            key={i}
            className={`rounded-md px-1.5 py-[1px] font-medium [box-decoration-break:clone] [-webkit-box-decoration-break:clone] transition-colors ${
              empty
                ? 'border border-dashed border-black/25 bg-black/[0.03] text-ink-2'
                : 'bg-[rgba(0,113,227,0.08)] text-accent-ink ring-1 ring-inset ring-[rgba(0,113,227,0.22)]'
            }`}
          >
            {empty ? m[1] : val}
          </span>
        )
      })}
    </>
  )
}
