/**
 * Utilidad centralizada de fecha y hora — SIGA-IVEAD (Frontend).
 *
 * REGLA OBLIGATORIA DEL SISTEMA:
 * - La base de datos almacena todos los campos `DateTime` en UTC real.
 * - En el frontend (panel administrativo y página web pública/landing), las fechas y horas
 *   de campos `DateTime` reales SIEMPRE se muestran en la **zona horaria local del navegador
 *   del usuario** (`formatLocalDateShort`, `formatLocalDateLong`, `formatLocalTimeShort`,
 *   `formatLocalTime24`, `formatTimeFromISO`).
 * - Para construir timestamps al enviar al backend, usar `buildLocalIsoDateTime` (convierte
 *   desde la hora local del usuario a UTC real `.toISOString()`).
 * - Los recordatorios de WhatsApp en el backend usan la **zona horaria fija configurada en
 *   Configuración del Sistema** (`system_settings.system_timezone`).
 * - Para campos SOLO FECHA (`@db.Date` sin hora, como `birthdate` o `session_date`): usar
 *   `extractDateOnly`, `formatDateShort`, `formatDateLong`.
 */

export const DEFAULT_LOCALE = "es-CO"

/**
 * Retorna el identificador IANA de la zona horaria del navegador del usuario.
 */
export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Bogota"
  } catch {
    return "America/Bogota"
  }
}

/**
 * Construye un string ISO en UTC real a partir de fecha (YYYY-MM-DD) y hora (HH:mm)
 * en la zona horaria local del navegador del usuario.
 */
export function buildLocalIsoDateTime(dateStr: string, timeHHMM: string): string {
  const cleanDate = dateStr.split("T")[0]
  const [year, month, day] = cleanDate.split("-").map(Number)
  const [rawH, rawM] = timeHHMM.split(":").map(Number)
  const hours = Number.isFinite(rawH) ? rawH : 0
  const minutes = Number.isFinite(rawM) ? rawM : 0
  return new Date(year, month - 1, day, hours, minutes, 0, 0).toISOString()
}

/**
 * Formatea una fecha/hora en una zona horaria IANA específica (útil para vista previa en Configuración).
 */
export function formatDateTimeInTimeZone(
  value: Date | string,
  timeZone: string,
  locale: string = DEFAULT_LOCALE
): string {
  try {
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) return String(value)
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date)
  } catch {
    return String(value)
  }
}

/**
 * Extrae solo la parte de la fecha (YYYY-MM-DD) de una cadena de fecha ISO
 * Útil para evitar problemas de zona horaria cuando solo necesitamos la fecha
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @returns Fecha en formato YYYY-MM-DD (ej: "2000-08-06")
 */
export function extractDateOnly(dateString: string): string {
  if (!dateString) return ""
  return dateString.split('T')[0]
}

/**
 * Parsea una fecha ISO y retorna los componentes (año, mes, día) en UTC
 * Evita problemas de zona horaria al trabajar solo con fechas
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @returns Objeto con año, mes (1-12) y día
 */
export function parseDateUTC(dateString: string): { year: number; month: number; day: number } | null {
  try {
    const dateOnly = extractDateOnly(dateString)
    if (!dateOnly) return null
    
    const [year, month, day] = dateOnly.split('-').map(Number)
    return { year, month, day }
  } catch {
    return null
  }
}

/**
 * Formatea una fecha en formato largo (ej: "6 de agosto de 2000")
 * Maneja correctamente las fechas UTC del backend
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @param locale - Locale para formatear (default: "es-CO")
 * @returns Fecha formateada (ej: "6 de agosto de 2000")
 */
export function formatDateLong(dateString: string, locale: string = "es-CO"): string {
  try {
    const parsed = parseDateUTC(dateString)
    if (!parsed) return dateString
    
    const { year, month, day } = parsed
    
    // Crear fecha usando UTC para evitar conversión de zona horaria
    const date = new Date(Date.UTC(year, month - 1, day))
    
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC", // Forzar UTC para mantener la fecha correcta
    })
  } catch {
    return dateString
  }
}

/**
 * Formatea una fecha en formato corto (ej: "6 ago 2000")
 * Maneja correctamente las fechas UTC del backend
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @param locale - Locale para formatear (default: "es-CO")
 * @returns Fecha formateada (ej: "6 ago 2000")
 */
export function formatDateShort(dateString: string, locale: string = "es-CO"): string {
  try {
    const parsed = parseDateUTC(dateString)
    if (!parsed) return dateString
    
    const { year, month, day } = parsed
    
    // Crear fecha usando UTC para evitar conversión de zona horaria
    const date = new Date(Date.UTC(year, month - 1, day))
    
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    })
  } catch {
    return dateString
  }
}

/**
 * Formatea un timestamp ISO completo (con hora) en la zona horaria local del navegador del usuario.
 * Usar para campos DateTime reales como sesiones de eventos, cultos, reuniones o created_at.
 */
export function formatLocalDateShort(dateString: string, locale: string = DEFAULT_LOCALE): string {
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return dateString
  }
}

/**
 * Formatea fecha larga de un timestamp ISO completo en la zona horaria local del navegador del usuario.
 */
export function formatLocalDateLong(dateString: string, locale: string = DEFAULT_LOCALE): string {
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString
    return date.toLocaleDateString(locale, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  } catch {
    return dateString
  }
}

/**
 * Formatea la hora (12h) de un timestamp ISO completo en la zona horaria local del usuario (ej: "9:00 a. m.").
 */
export function formatLocalTimeShort(dateString: string, locale: string = DEFAULT_LOCALE): string {
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ""
    return date.toLocaleTimeString(locale, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  } catch {
    return ""
  }
}

/**
 * Formatea la hora en formato 24h (HH:mm) de un timestamp ISO completo en la zona horaria local del usuario.
 * Ideal para inputs <input type="time"> y tarjetas de horario.
 */
export function formatLocalTime24(dateString: string): string {
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ""
    const hours = String(date.getHours()).padStart(2, "0")
    const minutes = String(date.getMinutes()).padStart(2, "0")
    return `${hours}:${minutes}`
  } catch {
    return ""
  }
}

/**
 * Formatea una fecha en formato numérico (ej: "06/08/2000")
 * Maneja correctamente las fechas UTC del backend
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @param locale - Locale para formatear (default: "es-CO")
 * @returns Fecha formateada (ej: "06/08/2000")
 */
export function formatDateNumeric(dateString: string, locale: string = "es-CO"): string {
  try {
    const parsed = parseDateUTC(dateString)
    if (!parsed) return dateString
    
    const { year, month, day } = parsed
    
    // Crear fecha usando UTC para evitar conversión de zona horaria
    const date = new Date(Date.UTC(year, month - 1, day))
    
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    })
  } catch {
    return dateString
  }
}

/**
 * Calcula la edad basándose en una fecha de nacimiento
 * Maneja correctamente las fechas UTC del backend
 * 
 * @param birthdate - Fecha de nacimiento en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @returns Edad en años
 */
export function calculateAge(birthdate: string): number {
  try {
    const parsed = parseDateUTC(birthdate)
    if (!parsed) return 0
    
    const { year, month, day } = parsed
    
    // Crear fechas usando UTC
    const today = new Date()
    const todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))
    const birthUTC = new Date(Date.UTC(year, month - 1, day))
    
    let age = todayUTC.getFullYear() - birthUTC.getFullYear()
    const monthDiff = todayUTC.getMonth() - birthUTC.getMonth()
    
    if (monthDiff < 0 || (monthDiff === 0 && todayUTC.getDate() < birthUTC.getDate())) {
      age--
    }
    
    return age
  } catch {
    return 0
  }
}

/**
 * Convierte una fecha ISO a formato YYYY-MM-DD para inputs de tipo date
 * Útil para prellenar campos de fecha en formularios
 * 
 * @param dateString - Fecha en formato ISO (ej: "2000-08-06T00:00:00.000Z")
 * @returns Fecha en formato YYYY-MM-DD (ej: "2000-08-06")
 */
export function formatDateForInput(dateString: string): string {
  return extractDateOnly(dateString)
}

/**
 * Formatea hora de un string ISO (HH:MM) en la zona horaria local del navegador del usuario.
 */
export function formatTimeFromISO(dateString: string): string {
  return formatLocalTime24(dateString)
}/**
 * Obtiene el día de la semana abreviado (LUN, MAR, etc.)
 */
export function getDayOfWeekShort(date: Date, locale = "es-ES"): string {
  return date.toLocaleDateString(locale, { weekday: "short" }).toUpperCase().slice(0, 3)
}/**
 * Obtiene el mes abreviado (ene, feb, etc.)
 */
export function getMonthShort(date: Date, locale = "es-ES"): string {
  return date.toLocaleDateString(locale, { month: "short" }).toLowerCase()
}
