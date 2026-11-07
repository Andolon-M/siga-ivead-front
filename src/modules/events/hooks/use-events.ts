import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import type { Event, EventFilters, EventStats, CreateEventRequest, UpdateEventRequest } from "../types"
import { eventsService } from "../services/events.service"

export function useEvents(filters?: EventFilters) {
  const [events, setEvents] = useState<Event[]>([])
  const [stats, setStats] = useState<EventStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await eventsService.getAllEvents(filters)
      setEvents(data)
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error("Error al cargar eventos")
      setError(errorObj)
    } finally {
      setLoading(false)
    }
  }, [filters?.status, filters?.responsible_id, filters?.ministry_id, filters?.has_price, filters?.limit, filters?.offset])

  const loadStats = useCallback(async () => {
    try {
      const statsData = await eventsService.getEventStats()
      setStats(statsData)
    } catch (err) {
      console.error("Error al obtener estadísticas de eventos:", err)
    }
  }, [])

  useEffect(() => {
    loadEvents()
    loadStats()
  }, [loadEvents, loadStats])

  const createEvent = useCallback(
    async (data: CreateEventRequest) => {
      try {
        const newEvent = await eventsService.createEvent(data)
        setEvents((prev) => [newEvent, ...prev])
        toast.success("Evento creado exitosamente")
        loadStats()
        return newEvent
      } catch (err) {
        console.error("Error al crear evento:", err)
        throw err
      }
    },
    [loadStats]
  )

  const updateEvent = useCallback(
    async (id: string | number, data: UpdateEventRequest) => {
      try {
        const updated = await eventsService.updateEvent(id, data)
        setEvents((prev) => prev.map((e) => (String(e.id) === String(id) ? updated : e)))
        toast.success("Evento actualizado exitosamente")
        loadStats()
        return updated
      } catch (err) {
        console.error("Error al actualizar evento:", err)
        throw err
      }
    },
    [loadStats]
  )

  const deleteEvent = useCallback(
    async (id: string | number) => {
      try {
        await eventsService.deleteEvent(id)
        setEvents((prev) => prev.filter((e) => String(e.id) !== String(id)))
        toast.success("Evento eliminado exitosamente")
        loadStats()
      } catch (err) {
        console.error("Error al eliminar evento:", err)
        throw err
      }
    },
    [loadStats]
  )

  return {
    events,
    stats,
    loading,
    error,
    refetch: loadEvents,
    refetchStats: loadStats,
    createEvent,
    updateEvent,
    deleteEvent,
  }
}
