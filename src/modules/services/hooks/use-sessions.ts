import { useState, useEffect, useCallback } from "react"
import { meetingsService } from "../services/meetings.service"
import type {
  MeetingSession,
  SessionFilters,
  GenerateSessionsRequest,
  CreateSessionRequest,
  UpdateSessionRequest,
} from "../types"

export function useSessions(filters?: SessionFilters) {
  const [sessions, setSessions] = useState<MeetingSession[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetchSessions = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const response = await meetingsService.getSessions(filters)
      setSessions(response.sessions)
      setTotal(response.total)
    } catch (err) {
      setError(err as Error)
      console.error("Error al obtener sesiones:", err)
    } finally {
      setIsLoading(false)
    }
  }, [
    filters?.recurring_meeting_id,
    filters?.status,
    filters?.date_from,
    filters?.date_to,
    filters?.limit,
    filters?.offset,
  ])

  useEffect(() => {
    fetchSessions()
  }, [fetchSessions])

  const generateSessions = useCallback(
    async (data: GenerateSessionsRequest) => {
      const result = await meetingsService.generateSessions(data)
      await fetchSessions()
      return result
    },
    [fetchSessions]
  )

  const createSession = useCallback(
    async (data: CreateSessionRequest) => {
      const result = await meetingsService.createSession(data)
      await fetchSessions()
      return result
    },
    [fetchSessions]
  )

  const updateSession = useCallback(
    async (id: string, data: UpdateSessionRequest) => {
      const result = await meetingsService.updateSession(id, data)
      await fetchSessions()
      return result
    },
    [fetchSessions]
  )

  const deleteSession = useCallback(
    async (id: string) => {
      await meetingsService.deleteSession(id)
      await fetchSessions()
    },
    [fetchSessions]
  )

  return {
    sessions,
    total,
    isLoading,
    error,
    refetch: fetchSessions,
    generateSessions,
    createSession,
    updateSession,
    deleteSession,
  }
}
