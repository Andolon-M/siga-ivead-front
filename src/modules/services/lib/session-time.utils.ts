import { buildLocalIsoDateTime } from "@/shared/lib/date-utils"

/**
 * Construye las marcas de tiempo ISO (UTC real a partir de la zona horaria local del usuario)
 * para crear/actualizar una sesión de culto.
 */
export function buildSessionIsoTimes(
  dateStr: string,
  startTimeHHMM: string,
  durationMinutes: number
): { session_date: string; start_time: string; end_time: string } {
  const [year, month, day] = dateStr.split("-").map(Number)

  const sessionDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
  const startIso = buildLocalIsoDateTime(dateStr, startTimeHHMM)
  const startTime = new Date(startIso)
  const endTime = new Date(startTime.getTime() + Math.max(1, durationMinutes) * 60_000)

  return {
    session_date: sessionDate.toISOString(),
    start_time: startTime.toISOString(),
    end_time: endTime.toISOString(),
  }
}

/**
 * Extrae el mensaje de error legible desde un error de Axios o Error estándar.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null) {
    const err = error as {
      response?: { data?: { message?: string; errors?: Array<{ msg?: string; message?: string }> } }
      message?: string
    }
    const validationMsg = err.response?.data?.errors?.[0]?.msg || err.response?.data?.errors?.[0]?.message
    if (validationMsg) return validationMsg
    if (err.response?.data?.message) return err.response.data.message
    if (err.message) return err.message
  }
  return fallback
}
