export type DurationUnit = "hours" | "minutes"

export function durationFromRange(
  startIso?: string | null,
  endIso?: string | null,
  fallbackHours = 1
): { value: string; unit: DurationUnit } {
  if (startIso && endIso) {
    const start = new Date(startIso)
    const end = new Date(endIso)
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const diffMinutes = Math.round((end.getTime() - start.getTime()) / 60_000)
      if (diffMinutes > 0) {
        if (diffMinutes >= 60 && diffMinutes % 30 === 0) {
          return { value: String(diffMinutes / 60), unit: "hours" }
        }
        return { value: String(diffMinutes), unit: "minutes" }
      }
    }
  }
  return { value: String(fallbackHours), unit: "hours" }
}

export function getDurationMinutes(
  durationValue: string,
  durationUnit: DurationUnit
): number | null {
  const num = Number(durationValue)
  if (!Number.isFinite(num) || num <= 0) return null
  const minutes = durationUnit === "hours" ? Math.round(num * 60) : Math.round(num)
  return minutes >= 1 ? minutes : null
}

export function computeEndDateFromDuration(
  startLocalValue: string,
  durationValue: string,
  durationUnit: DurationUnit
): Date | null {
  if (!startLocalValue) return null
  const start = new Date(startLocalValue)
  if (Number.isNaN(start.getTime())) return null
  const minutes = getDurationMinutes(durationValue, durationUnit)
  if (!minutes) return null
  return new Date(start.getTime() + minutes * 60_000)
}

export function formatCalculatedEndLabel(endDate: Date | null): string | null {
  if (!endDate || Number.isNaN(endDate.getTime())) return null
  const formatted = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(endDate)
  return `Finaliza: ${formatted}`
}
