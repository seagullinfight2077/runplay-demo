import { tx, ui } from './i18n'
import type { Lang, T } from './i18n'

/** Shared parameter validation used by every Copy / Run / Open-in / Download action. */

export type FieldError = 'required' | 'currency' | 'duration'

export const MIN_MINUTES = 1
export const MAX_MINUTES = 60

const supportedCurrencies: Set<string> = (() => {
  try {
    return new Set(Intl.supportedValuesOf('currency'))
  } catch {
    return new Set<string>()
  }
})()

/** Returns an upper-cased ISO 4217 code, or null when the value is not a real currency code. */
export function normalizeCurrency(raw: string | undefined): string | null {
  const code = (raw ?? '').trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return null
  if (supportedCurrencies.size > 0 && !supportedCurrencies.has(code)) return null
  return code
}

const HOUR_RE = /\d\s*h(?:rs?|ours?)?\b|\bhoras?\b|小時|小时/i

/**
 * Parses a free-form listening time ("5 minutes", "5 分鐘", "1 hour") into whole
 * seconds. Returns null if no number is present or it falls outside 1–60 minutes.
 */
export function normalizeDurationSeconds(raw: string | undefined): number | null {
  const v = (raw ?? '').trim()
  const m = v.match(/\d+(?:[.,]\d+)?/)
  if (!m) return null
  const n = Number(m[0].replace(',', '.'))
  if (!Number.isFinite(n)) return null
  const minutes = HOUR_RE.test(v) ? n * 60 : n
  if (minutes < MIN_MINUTES || minutes > MAX_MINUTES) return null
  return Math.round(minutes * 60)
}

const minutesLabel: T = { en: '{n} min', 'zh-tw': '{n} 分鐘', es: '{n} min' }

/** Human label derived from normalized seconds (never the raw input). */
export function formatDuration(seconds: number, lang: Lang): string {
  const min = Math.round(seconds / 60)
  return tx(minutesLabel, lang).replace('{n}', String(min))
}

/** Validates every input of a workflow. Returns `{ [key]: error }` for invalid fields only. */
export function validateInputs(
  inputs: { key: string }[],
  vars: Record<string, string>,
): Record<string, FieldError> {
  const errors: Record<string, FieldError> = {}
  for (const { key } of inputs) {
    const v = vars[key] ?? ''
    if (!v.trim()) errors[key] = 'required'
    else if (key === 'currency' && !normalizeCurrency(v)) errors[key] = 'currency'
    else if (key === 'duration' && normalizeDurationSeconds(v) === null) errors[key] = 'duration'
  }
  return errors
}

export function errorMessage(err: FieldError, lang: Lang): string {
  if (err === 'currency') return tx(ui.drawer.invalidCurrency, lang)
  if (err === 'duration') return tx(ui.drawer.invalidDuration, lang).replace('{max}', String(MAX_MINUTES))
  return tx(ui.drawer.required, lang)
}

/** Toast text: "fill in" when anything is empty, otherwise "check the highlighted fields". */
export function errorToast(errors: Record<string, FieldError>, lang: Lang): string {
  return Object.values(errors).includes('required') ? tx(ui.drawer.toastMissing, lang) : tx(ui.drawer.toastInvalid, lang)
}
