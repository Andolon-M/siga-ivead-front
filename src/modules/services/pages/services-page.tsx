import { useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover"
import { Calendar as CalendarPicker } from "@/shared/components/ui/calendar"
import { Calendar, Plus, CalendarDays, LayoutList } from "lucide-react"
import { DayFilter } from "../components/day-filter"
import { ServiceCard } from "../components/service-card"
import {
  CreateServiceDialog,
  type CreateServiceSubmitPayload,
} from "../components/create-service-dialog"
import { EditServiceDialog } from "../components/edit-service-dialog"
import { ApartarFechasDialog } from "../components/apartar-fechas-dialog"
import { MeetingsTemplatesTab } from "../components/meetings-templates-tab"
import { useRecurringMeetings } from "../hooks/use-meetings"
import { useSessions } from "../hooks/use-sessions"
import {
  startOfDay,
  addDays,
  startOfMonth,
  endOfMonth,
  format,
  isSameDay,
} from "date-fns"
import { es } from "date-fns/locale"
import { buildSessionIsoTimes, getApiErrorMessage } from "../lib/session-time.utils"
import type {
  RecurringMeeting,
  UpdateRecurringMeetingRequest,
  GenerateSessionsRequest,
  CreateSessionRequest,
} from "../types"

type AgendaRange = "day" | "week" | "month"

export function ServicesPage() {
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState<Date>(startOfDay(new Date()))
  const [agendaRange, setAgendaRange] = useState<AgendaRange>("day")
  const [isCalendarPopoverOpen, setIsCalendarPopoverOpen] = useState(false)

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isApartarFechasOpen, setIsApartarFechasOpen] = useState(false)
  const [apartarDefaultMeetingId, setApartarDefaultMeetingId] = useState<string | undefined>(
    undefined
  )
  const [selectedMeeting, setSelectedMeeting] = useState<RecurringMeeting | null>(null)

  const {
    meetings,
    isLoading: isLoadingMeetings,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    refetch: refetchMeetings,
  } = useRecurringMeetings()

  const { dateFrom, dateTo } = useMemo(() => {
    if (agendaRange === "month") {
      return {
        dateFrom: format(startOfMonth(selectedDate), "yyyy-MM-dd"),
        dateTo: format(endOfMonth(selectedDate), "yyyy-MM-dd"),
      }
    }
    if (agendaRange === "week") {
      return {
        dateFrom: format(selectedDate, "yyyy-MM-dd"),
        dateTo: format(addDays(selectedDate, 6), "yyyy-MM-dd"),
      }
    }
    return {
      dateFrom: format(selectedDate, "yyyy-MM-dd"),
      dateTo: format(selectedDate, "yyyy-MM-dd"),
    }
  }, [selectedDate, agendaRange])

  const {
    sessions,
    isLoading: isLoadingSessions,
    generateSessions,
    createSession,
  } = useSessions({
    date_from: dateFrom,
    date_to: dateTo,
  })

  const filteredSessions = useMemo(() => {
    if (agendaRange !== "day") return sessions
    const selectedDateStr = format(selectedDate, "yyyy-MM-dd")
    return sessions.filter((s) => s.session_date?.split("T")[0] === selectedDateStr)
  }, [sessions, selectedDate, agendaRange])

  // Si la fecha seleccionada cae fuera de los 30 días desde hoy, anclar DayFilter a la fecha seleccionada
  const dayFilterStartDate = useMemo(() => {
    const today = startOfDay(new Date())
    const maxDefault = addDays(today, 29)
    if (selectedDate < today || selectedDate > maxDefault) {
      return selectedDate
    }
    return today
  }, [selectedDate])

  const handleCreateService = async ({ meeting, initialSession }: CreateServiceSubmitPayload) => {
    const createdMeeting = await createMeeting(meeting)

    if (initialSession && createdMeeting?.id) {
      const times = buildSessionIsoTimes(
        initialSession.session_date,
        meeting.start_time,
        meeting.duration_minutes
      )
      await createSession({
        recurring_meeting_id: createdMeeting.id,
        ...times,
        special_type_id: initialSession.special_type_id ?? null,
        notes: initialSession.notes,
      })
      await refetchMeetings()
      const [y, m, d] = initialSession.session_date.split("-").map(Number)
      setSelectedDate(new Date(y, m - 1, d))
      toast.success(`Reunión "${createdMeeting.name}" creada y agendada`)
    } else {
      toast.success(`Servicio "${createdMeeting?.name ?? meeting.name}" creado exitosamente`)
    }

    setIsCreateModalOpen(false)
  }

  const handleEditService = async (id: string, data: UpdateRecurringMeetingRequest) => {
    await updateMeeting(id, data)
    toast.success("Servicio actualizado exitosamente")
    setIsEditModalOpen(false)
    setSelectedMeeting(null)
  }

  const handleDeleteMeeting = async (meeting: RecurringMeeting) => {
    if (
      !confirm(
        `¿Eliminar la plantilla "${meeting.name}"? Las sesiones ya agendadas conservarán su historial.`
      )
    ) {
      return
    }
    try {
      await deleteMeeting(meeting.id)
      toast.success("Servicio eliminado exitosamente")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Error al eliminar el servicio"))
    }
  }

  const handleGenerateSessions = async (data: GenerateSessionsRequest) => {
    const result = await generateSessions(data)
    await refetchMeetings()
    return result
  }

  const handleCreateSession = async (data: CreateSessionRequest) => {
    const created = await createSession(data)
    await refetchMeetings()
    if (data.session_date) {
      const dateOnly = data.session_date.split("T")[0]
      const [y, m, d] = dateOnly.split("-").map(Number)
      setSelectedDate(new Date(y, m - 1, d))
    }
    return created
  }

  const handleOpenApartar = (meeting?: RecurringMeeting) => {
    setApartarDefaultMeetingId(meeting?.id)
    setIsApartarFechasOpen(true)
  }

  const handleEditMeeting = (meeting: RecurringMeeting) => {
    setSelectedMeeting(meeting)
    setIsEditModalOpen(true)
  }

  const handleServiceCardClick = (sessionId: string) => {
    navigate(`/admin/services/session/${sessionId}`)
  }

  const isTodaySelected = isSameDay(selectedDate, startOfDay(new Date()))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cultos</h1>
          <p className="text-muted-foreground mt-1">
            Gestiona la agenda de cultos, reuniones individuales y plantillas recurrentes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenApartar()}
          >
            <Calendar className="h-4 w-4 mr-2" />
            Apartar fechas
          </Button>
          <Button size="sm" onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Servicio
          </Button>
        </div>
      </div>

      {/* Pestañas: Agenda y Plantillas */}
      <Tabs defaultValue="agenda" className="space-y-4">
        <TabsList>
          <TabsTrigger value="agenda" className="gap-2">
            <CalendarDays className="h-4 w-4" />
            Agenda
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-2">
            <LayoutList className="h-4 w-4" />
            Plantillas de Cultos ({meetings.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agenda" className="space-y-4">
          {/* Barra de navegación de fecha y rango */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Popover open={isCalendarPopoverOpen} onOpenChange={setIsCalendarPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 capitalize">
                    <Calendar className="h-4 w-4" />
                    {format(selectedDate, "d 'de' MMMM yyyy", { locale: es })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarPicker
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => {
                      if (date) {
                        setSelectedDate(startOfDay(date))
                        setIsCalendarPopoverOpen(false)
                      }
                    }}
                    locale={es}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              {!isTodaySelected && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDate(startOfDay(new Date()))}
                >
                  Volver a hoy
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
              {(
                [
                  { key: "day", label: "Día" },
                  { key: "week", label: "7 días" },
                  { key: "month", label: "Mes" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAgendaRange(item.key)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    agendaRange === item.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tira de días */}
          <DayFilter
            selectedDate={selectedDate}
            onDateSelect={(date) => setSelectedDate(startOfDay(date))}
            startDate={dayFilterStartDate}
          />

          {/* Lista de sesiones */}
          <div className="space-y-4">
            {isLoadingSessions ? (
              <div className="rounded-lg border p-12 text-center text-muted-foreground">
                Cargando cultos...
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="rounded-lg border border-dashed p-12 text-center text-muted-foreground">
                <p className="text-lg font-medium">
                  No hay cultos agendados en{" "}
                  {agendaRange === "day"
                    ? "esta fecha"
                    : agendaRange === "week"
                      ? "estos 7 días"
                      : "este mes"}
                </p>
                <p className="text-sm mt-1">
                  Crea una reunión individual o aparta fechas para un servicio existente.
                </p>
                <div className="flex flex-wrap gap-2 justify-center mt-4">
                  <Button onClick={() => setIsCreateModalOpen(true)} variant="outline">
                    Nuevo Servicio / Individual
                  </Button>
                  <Button onClick={() => handleOpenApartar()}>
                    Apartar fechas
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredSessions.map((session) => (
                  <ServiceCard
                    key={session.id}
                    session={session}
                    onClick={() => handleServiceCardClick(session.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <MeetingsTemplatesTab
            meetings={meetings}
            isLoading={isLoadingMeetings}
            onEdit={handleEditMeeting}
            onDelete={handleDeleteMeeting}
            onSchedule={handleOpenApartar}
            onCreateNew={() => setIsCreateModalOpen(true)}
          />
        </TabsContent>
      </Tabs>

      {/* Modales */}
      <CreateServiceDialog
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSubmit={handleCreateService}
        defaultDate={selectedDate}
      />

      <EditServiceDialog
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        service={selectedMeeting}
        onSubmit={handleEditService}
      />

      <ApartarFechasDialog
        open={isApartarFechasOpen}
        onOpenChange={(open) => {
          setIsApartarFechasOpen(open)
          if (!open) setApartarDefaultMeetingId(undefined)
        }}
        meetings={meetings}
        defaultMeetingId={apartarDefaultMeetingId}
        defaultDate={selectedDate}
        onGenerateSessions={handleGenerateSessions}
        onCreateSession={handleCreateSession}
      />
    </div>
  )
}
