import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import type {
  CreateSessionData,
  EventSession,
  UpdateSessionData,
} from "../types"
import { eventSessionsService } from "../services/event-sessions.service"

function getErrorMessage(err: unknown, fallback: string): string {
  const apiMessage = (err as any)?.response?.data?.message
  if (typeof apiMessage === "string" && apiMessage.trim()) {
    return apiMessage
  }
  if (err instanceof Error && err.message) {
    return err.message
  }
  return fallback
}

function sortSessionsByStartDate(list: EventSession[]): EventSession[] {
  return [...list].sort((a, b) => {
    const timeA = new Date(a.startDate).getTime()
    const timeB = new Date(b.startDate).getTime()
    if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0
    return timeA - timeB
  })
}

function isCalendarConflictError(err: unknown): boolean {
  const axiosErr = err as {
    response?: { status?: number; data?: { data?: { conflicts?: unknown } } }
  }
  return (
    axiosErr?.response?.status === 409 &&
    Array.isArray(axiosErr?.response?.data?.data?.conflicts)
  )
}

export function useEventSessions(eventId: string | number | undefined) {
  const [sessions, setSessions] = useState<EventSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetchSessions = useCallback(async () => {
    if (!eventId) {
      setSessions([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const data = await eventSessionsService.getSessions(eventId)
      setSessions(sortSessionsByStartDate(data))
    } catch (err) {
      const errorObj =
        err instanceof Error ? err : new Error("Error al cargar las sesiones")
      setError(errorObj)
      toast.error(getErrorMessage(err, "Error al cargar las sesiones del evento"))
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  const createSession = useCallback(
    async (data: CreateSessionData) => {
      if (!eventId) return

      try {
        const created = await eventSessionsService.createSession(eventId, data)
        setSessions((prev) => sortSessionsByStartDate([...prev, created]))
        toast.success("Sesión creada exitosamente")
      } catch (err) {
        if (!isCalendarConflictError(err)) {
          toast.error(getErrorMessage(err, "Error al crear la sesión"))
        }
        throw err
      }
    },
    [eventId]
  )

  const updateSession = useCallback(
    async (sessionId: string | number, data: UpdateSessionData) => {
      if (!eventId) return

      try {
        const updated = await eventSessionsService.updateSession(
          eventId,
          sessionId,
          data
        )
        setSessions((prev) =>
          sortSessionsByStartDate(
            prev.map((item) =>
              String(item.id) === String(sessionId) ? updated : item
            )
          )
        )
        toast.success("Sesión actualizada exitosamente")
      } catch (err) {
        if (!isCalendarConflictError(err)) {
          toast.error(getErrorMessage(err, "Error al actualizar la sesión"))
        }
        throw err
      }
    },
    [eventId]
  )

  const deleteSession = useCallback(
    async (sessionId: string | number) => {
      if (!eventId) return

      try {
        await eventSessionsService.deleteSession(eventId, sessionId)
        setSessions((prev) =>
          prev.filter((item) => String(item.id) !== String(sessionId))
        )
        toast.success("Sesión eliminada exitosamente")
      } catch (err) {
        toast.error(getErrorMessage(err, "Error al eliminar la sesión"))
        throw err
      }
    },
    [eventId]
  )

  return {
    sessions,
    loading,
    error,
    refetch: fetchSessions,
    createSession,
    updateSession,
    deleteSession,
  }
}
