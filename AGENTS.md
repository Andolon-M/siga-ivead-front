# Regla Obligatoria de Zona Horaria — SIGA-IVEAD (Frontend)

Todo manejo y formateo de fecha y hora en este repositorio **DEBE** pasar por la utilidad centralizada:

- **Archivo central:** `src/shared/lib/date-utils.ts`

## Reglas estrictas
1. **Visualización en Admin y Página Pública (Landing):** Todos los campos `DateTime` reales (sesiones de cultos, eventos, reuniones internas, calendario, recordatorios, `created_at`) **DEBEN mostrarse en la zona horaria local del navegador/ubicación del usuario**:
   - Usar `formatLocalDateShort`, `formatLocalDateLong`, `formatLocalTimeShort`, `formatLocalTime24`, `formatTimeFromISO`.
   - Para enviar timestamps al backend: usar `buildLocalIsoDateTime(dateStr, timeHHMM)` (o `buildSessionIsoTimes` para cultos), que convierte la hora local del usuario a **UTC real** (`.toISOString()`).
2. **Notificaciones del sistema (WhatsApp):** Usan la zona horaria fija configurada en **Configuración del Sistema → General** (`system_settings.system_timezone`). Para vistas previas en esa pantalla, usar `formatDateTimeInTimeZone(date, tz)`.
3. **Campos solo fecha (`@db.Date` sin hora, como `birthdate` o `session_date`):**
   - Usar `extractDateOnly`, `formatDateShort`, `formatDateLong`.
   - **NUNCA** usar `formatDateShort` sobre un `DateTime` con hora (como `next_session_date`), porque corta el string en UTC.
4. **Prohibido:** No leer `getUTCHours()` para mostrar horas al usuario ni usar `Date.UTC(y, m - 1, d, hour, minute)` con horas de reloj local.
