import { Database, FileCode2, Search, ShieldCheck } from 'lucide-react'
import { useLang, tx, ui } from '../i18n'
import { useWave1 } from '../wave1'
import { CopyButton, SectionHead, Wave1Status } from './Wave1Bits'
import { RaycastGlowCard } from './RaycastGlow'

/** Upcoming Pro endpoint — preview only, not live. */
const ENDPOINT = 'mcp.runplay.ai'

const CONFIG = `{
  "mcpServers": {
    "runplay": {
      "type": "http",
      "url": "https://${ENDPOINT}/mcp"
    }
  }
}`

export function McpPreview() {
  const { lang } = useLang()
  const { feed, loading } = useWave1()
  const indexed = feed?.mcpIndex.length ?? 0
  const sources = feed?.sources.length ?? 0

  return (
    <section id="mcp" aria-labelledby="mcp-title" className="px-4 py-24 md:px-6 md:py-28">
      <div className="mx-auto max-w-[1200px]">
        <SectionHead eyebrow={tx(ui.mcp.eyebrow, lang)} title={tx(ui.mcp.title, lang)} titleId="mcp-title">
          {feed && (
            <p className="mt-4 text-pretty text-[17px] leading-relaxed text-ink-2 md:text-lg">
              {tx(ui.mcp.subtitle, lang).replace('{n}', String(indexed))}
            </p>
          )}
        </SectionHead>

        {!feed ? (
          <Wave1Status loading={loading} />
        ) : (
          <RaycastGlowCard radius={24} lift={false} className="mt-8 md:mt-12">
            <div className="surface-stage overflow-hidden rounded-[24px]">
              {/* Window chrome */}
              <div className="flex min-h-12 flex-wrap items-center gap-3 border-b border-line/[0.06] px-4 py-2 md:px-6">
                <span className="flex gap-2" aria-hidden="true">
                  <span className="h-3 w-3 rounded-full bg-line/[0.10]" />
                  <span className="h-3 w-3 rounded-full bg-line/[0.10]" />
                  <span className="h-3 w-3 rounded-full bg-line/[0.10]" />
                </span>
                <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-[#B45309]/25 bg-[#B45309]/[0.06] px-3 py-1 text-[12px] font-medium text-[#92400E] dark:border-[#F59E0B]/25 dark:bg-[#F59E0B]/[0.08] dark:text-[#FBBF24]">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-current opacity-80" aria-hidden="true" />
                  <span className="min-w-0">{tx(ui.mcp.status, lang)}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                {/* Left: stats + endpoint + capabilities */}
                <div className="flex flex-col gap-6 border-b border-line/[0.06] p-6 md:p-8 lg:border-r lg:border-b-0">
                  <div className="flex items-end gap-8">
                    <div>
                      <p className="font-mono text-[48px] leading-none font-medium tracking-[-0.04em] text-ink tabular-nums">{indexed}</p>
                      <p className="mt-2 text-[13px] text-ink-2">{tx(ui.mcp.indexed, lang)}</p>
                    </div>
                    {sources > 0 && (
                      <div>
                        <p className="font-mono text-[32px] leading-none font-medium tracking-[-0.03em] text-ink/80 tabular-nums">{sources}</p>
                        <p className="mt-2 text-[13px] text-ink-2">{tx(ui.mcp.sources, lang)}</p>
                      </div>
                    )}
                  </div>

                  <div className="surface-well rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="meta-label">{tx(ui.mcp.endpointLabel, lang)}</p>
                      <span className="rounded-full border border-line/[0.10] px-2 py-1 text-[11px] font-medium text-meta">
                        {tx(ui.mcp.notLive, lang)}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-[16px] text-ink [overflow-wrap:anywhere]">{ENDPOINT}</p>
                  </div>

                  <ul className="space-y-3 text-[14px] text-ink-2">
                    {[
                      { icon: Search, label: ui.mcp.feature1 },
                      { icon: FileCode2, label: ui.mcp.feature2 },
                      { icon: ShieldCheck, label: ui.mcp.feature3 },
                      { icon: Database, label: { en: 'Cloudflare D1', 'zh-tw': 'Cloudflare D1', es: 'Cloudflare D1' } },
                    ].map(({ icon: Icon, label }) => (
                      <li key={label.en} className="flex items-center gap-3">
                        <span className="surface-well flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        {tx(label, lang)}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right: config snippet */}
                <div className="flex min-w-0 flex-col p-6 md:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] font-semibold text-ink">{tx(ui.mcp.configLabel, lang)}</p>
                    <CopyButton text={CONFIG} label={ui.mcp.copyConfig} />
                  </div>
                  <pre
                    aria-label={tx(ui.mcp.configLabel, lang)}
                    className="soft-scroll mt-4 flex-1 overflow-x-auto rounded-2xl bg-[#0B0C10] p-6 font-mono text-[13px] leading-relaxed text-[#D4D7E0] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] dark:bg-black/50"
                  >
                    <code>{CONFIG}</code>
                  </pre>
                  <p className="mt-3 text-[12px] text-meta">{tx(ui.mcp.configNote, lang)}</p>
                </div>
              </div>
            </div>
          </RaycastGlowCard>
        )}
      </div>
    </section>
  )
}
