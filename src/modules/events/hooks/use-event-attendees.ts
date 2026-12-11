import { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import type { Attendee, FinancialSummary, RegisterAttendeeData } from "../types"
import {
  eventAttendanceService,
  type RegisterPaymentPayload,
} from "../services/event-attendance.service"

export function useEventAttendees(eventId: string | number | undefined) {
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [financialSummary, setFinancialSummary] = useState<FinancialSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const loadData = useCallback(async () => {
    if (!eventId) {
      setAttendees([])
      setFinancialSummary(null)
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const [attendeesList, summary] = await Promise.all([
        eventAttendanceService.getAttendees(eventId),
        eventAttendanceService.getFinancialSummary(eventId).catch(() => null),
      ])
      setAttendees(attendeesList)
      setFinancialSummary(summary)
    } catch (err) {
      const errorObj =
        err instanceof Error ? err : new Error("Error al cargar los asistentes del evento")
      setError(errorObj)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const registerAttendee = useCallback(
    async (data: RegisterAttendeeData) => {
      if (!eventId) return
      try {
        await eventAttendanceService.registerAttendee(eventId, data)
        toast.success("Asistente registrado exitosamente")
        await loadData()
      } catch (err) {
        console.error("Error al registrar asistente:", err)
        throw err
      }
    },
    [eventId, loadData]
  )

  const deleteAttendee = useCallback(
    async (attendanceId: string | number) => {
      if (!eventId) return
      try {
        await eventAttendanceService.deleteAttendee(eventId, attendanceId)
        toast.success("Inscripción eliminada exitosamente")
        await loadData()
      } catch (err) {
        console.error("Error al eliminar asistente:", err)
        throw err
      }
    },
    [eventId, loadData]
  )

  const registerPayment = useCallback(
    async (attendanceId: string | number, data: RegisterPaymentPayload) => {
      if (!eventId) return
      try {
        await eventAttendanceService.registerPayment(eventId, attendanceId, data)
        toast.success(
          data.type === "EXONERADO"
            ? "Asistente marcado como exonerado"
            : "Pago registrado exitosamente"
        )
        await loadData()
      } catch (err) {
        console.error("Error al registrar pago:", err)
        throw err
      }
    },
    [eventId, loadData]
  )

  return {
    attendees,
    financialSummary,
    loading,
    error,
    refetch: loadData,
    registerAttendee,
    deleteAttendee,
    registerPayment,
  }
}
