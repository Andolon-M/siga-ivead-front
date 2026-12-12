import { useCallback, useEffect, useState } from "react"
import { calendarService } from "../services/calendar.service"
import type { CalendarEntriesFilters, CalendarEntry } from "../types"

export function useCalendarEntries(filters?: CalendarEntriesFilters) {
  const [entries, setEntries] = useState<CalendarEntry[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const from = filters?.from
  const to = filters?.to
  const sourceType = filters?.source_type
  const venueId = filters?.venue_id
  const ministryId = filters?.ministry_id
  const status = filters?.status
  const visibility = filters?.visibility

  const fetchEntries = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await calendarService.getEntries({
        from,
        to,
        source_type: sourceType,
        venue_id: venueId,
        ministry_id: ministryId,
        status,
        visibility,
      })
      setEntries(data)
    } catch (err) {
      console.error("Error al cargar entradas del calendario:", err)
      setError("No se pudieron cargar las actividades del calendario")
    } finally {
      setLoading(false)
    }
  }, [from, to, sourceType, venueId, ministryId, status, visibility])

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await calendarService.getEntries({
          from,
          to,
          source_type: sourceType,
          venue_id: venueId,
          ministry_id: ministryId,
          status,
          visibility,
        })
        if (!active) return
        setEntries(data)
      } catch (err) {
        if (!active) return
        console.error("Error al cargar entradas del calendario:", err)
        setError("No se pudieron cargar las actividades del calendario")
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [from, to, sourceType, venueId, ministryId, status, visibility])

  const getEntryById = useCallback(async (id: string | number): Promise<CalendarEntry> => {
    return calendarService.getEntryById(id)
  }, [])

  return {
    entries,
    loading,
    error,
    refetch: fetchEntries,
    getEntryById,
  }
}
