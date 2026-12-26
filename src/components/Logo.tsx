/** Official RunPlay day logo (brushed-titanium Möbius). */
export function Emblem({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo-day.png`}
      alt="RunPlay"
      width={512}
      height={512}
      decoding="async"
      className={`${className} shrink-0 object-contain`}
    />
  )
}
