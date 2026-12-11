/**
 * Construye las marcas de tiempo ISO en UTC para crear/actualizar una sesión de culto,
 * manteniendo total coherencia con el backend (que guarda horas en UTC sin desplazamiento)
 * y con formatTimeFromISO en date-utils.ts.
 */
export function buildSessionIsoTimes(
  dateStr: string,
  startTimeHHMM: string,
  durationMinutes: number
): { session_date: string; start_time: string; end_time: string } {
  const [hours, minutes] = startTimeHHMM.split(":").map(Number)
  const [year, month, day] = dateStr.split("-").map(Number)

  const sessionDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
  const startTime = new Date(Date.UTC(year, month - 1, day, hours || 0, minutes || 0, 0, 0))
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
