import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import type { Event, UpdateEventRequest } from "../types"
import { eventsService } from "../services/events.service"

export function useEvent(eventId: string | number | undefined) {
  const [event, setEvent] = useState<Event | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const loadEvent = useCallback(async () => {
    if (!eventId) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const data = await eventsService.getEventById(eventId)
      setEvent(data)
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error("Error al cargar el evento")
      setError(errorObj)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  const updateEvent = useCallback(
    async (data: UpdateEventRequest) => {
      if (!eventId) return null

      try {
        const updated = await eventsService.updateEvent(eventId, data)
        setEvent(updated)
        toast.success("Evento actualizado exitosamente")
        return updated
      } catch (err) {
        console.error("Error al actualizar evento:", err)
        throw err
      }
    },
    [eventId]
  )

  const deleteEvent = useCallback(async () => {
    if (!eventId) return

    try {
      await eventsService.deleteEvent(eventId)
      setEvent(null)
      toast.success("Evento eliminado exitosamente")
    } catch (err) {
      console.error("Error al eliminar evento:", err)
      throw err
    }
  }, [eventId])

  return {
    event,
    loading,
    error,
    refetch: loadEvent,
    updateEvent,
    deleteEvent,
  }
}
