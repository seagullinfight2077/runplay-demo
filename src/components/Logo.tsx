export function Emblem({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1D1D1F" />
      <path d="M12 9.5v13l10.5-6.5z" fill="#FFFFFF" />
      <circle cx="24.5" cy="7.5" r="3" fill="#0071E3" />
    </svg>
  )
}
