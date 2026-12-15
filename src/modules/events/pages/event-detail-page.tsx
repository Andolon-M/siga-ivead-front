import { useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Badge } from "@/shared/components/ui/badge"
import { Label } from "@/shared/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import {
  ArrowLeft,
  Users,
  DollarSign,
  CheckCircle,
  Clock,
  Edit,
  Trash2,
  CalendarDays,
  MapPin,
  Loader2,
  PlayCircle,
  XCircle,
  MoreVertical,
  Globe,
  Lock,
} from "lucide-react"
import { usePermission } from "@/shared/hooks/use-permission"
import { useEvent } from "../hooks/use-event"
import { useEventSessions } from "../hooks/use-event-sessions"
import { useEventAttendees } from "../hooks/use-event-attendees"
import { EditEventDialog } from "../components/edit-event-dialog"
import { EventSessionsTab } from "../components/event-sessions-tab"
import { EventAttendeesTab } from "../components/event-attendees-tab"
import { EventFinancialTab } from "../components/event-financial-tab"
import { EventRemindersTab } from "../components/event-reminders-tab"
import { EventScannerTab } from "../components/event-scanner-tab"
import { AttendeeQrDialog } from "../components/attendee-qr-dialog"
import type {
  Attendee,
  CreateSessionData,
  EventStatus,
  RegisterAttendeeData,
  UpdateEventRequest,
  UpdateSessionData,
} from "../types"
import {
  EVENT_STATUS_LABELS,
  MEMBER_STATUS_LABELS,
  getAvailableStatusTransitions,
} from "../types"

const eventStatusColors: Record<EventStatus, "secondary" | "default" | "outline" | "destructive"> = {
  PLANIFICADO: "secondary",
  ACTIVO: "default",
  EN_CURSO: "default",
  FINALIZADO: "outline",
  CANCELADO: "destructive",
}

const eventStatusExtraClasses: Partial<Record<EventStatus, string>> = {
  EN_CURSO: "bg-blue-600 text-white hover:bg-blue-600/90 border-transparent",
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const canUpdateEvent = usePermission("events", "update")
  const canDeleteEvent = usePermission("events", "delete")
  const hasManageAttendance = usePermission("events", "manage_attendance")
  const canManageAttendance = hasManageAttendance || canUpdateEvent

  const [activeTab, setActiveTab] = useState("details")
  const [isEditEventModalOpen, setIsEditEventModalOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [qrAttendee, setQrAttendee] = useState<Attendee | null>(null)
  const [isQRModalOpen, setIsQRModalOpen] = useState(false)

  const { event, loading, error, refetch: refetchEvent, updateEvent, deleteEvent } = useEvent(id)
  const {
    sessions,
    loading: loadingSessions,
    refetch: refetchSessions,
    createSession,
    updateSession,
    deleteSession,
  } = useEventSessions(id)
  const {
    attendees,
    financialSummary,
    loading: loadingAttendees,
    refetch: refetchAttendees,
    registerAttendee,
    deleteAttendee,
    registerPayment,
  } = useEventAttendees(id)

  const handleQuickStatusChange = async (newStatus: EventStatus) => {
    try {
      await updateEvent({ status: newStatus })
    } catch (err) {
      console.error("Error al cambiar estado:", err)
    }
  }

  const handleDeleteEvent = async () => {
    try {
      await deleteEvent()
      navigate("/admin/events")
    } catch (err) {
      console.error("Error al eliminar evento:", err)
    }
  }

  const handleUpdateEvent = async (data: UpdateEventRequest) => {
    try {
      await updateEvent(data)
      setIsEditEventModalOpen(false)
    } catch (err) {
      console.error("Error al actualizar evento:", err)
    }
  }

  const handleCreateSession = async (data: CreateSessionData) => {
    const wasSingleSession = !event?.has_multiple_sessions
    const previousCount = sessions.length
    await createSession(data)
    await refetchEvent()
    if (wasSingleSession && previousCount >= 1) {
      toast.info("El evento ahora cuenta con múltiples sesiones; el modo de sesión única se desactivó automáticamente.")
    }
  }

  const handleUpdateSession = async (sessionId: string | number, data: UpdateSessionData) => {
    await updateSession(sessionId, data)
    await refetchEvent()
  }

  const handleDeleteSession = async (sessionId: string | number) => {
    await deleteSession(sessionId)
    await refetchEvent()
  }

  const handleRegisterAttendee = async (data: RegisterAttendeeData) => {
    await registerAttendee(data)
    await refetchEvent()
  }

  const handleDeleteAttendee = async (attendanceId: string | number) => {
    await deleteAttendee(attendanceId)
    await refetchEvent()
  }

  const handleShowQR = (attendee: Attendee) => {
    setQrAttendee(attendee)
    setIsQRModalOpen(true)
  }

  const handleCheckInSuccess = () => {
    void refetchSessions()
    void refetchAttendees()
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Cargando detalles del evento...</p>
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 text-center">
        <p className="text-lg font-medium text-destructive">
          {error?.message || "Evento no encontrado"}
        </p>
        <Button variant="outline" onClick={() => navigate("/admin/events")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver a Eventos
        </Button>
      </div>
    )
  }

  const totalRegistered = attendees.length
  const confirmedCount = attendees.filter(
    (a) => a.status === "CONFIRMADO" || a.status === "ASISTIO"
  ).length
  const pendingCount = attendees.filter((a) => a.status === "REGISTRADO").length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/events")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold">{event.title}</h1>
              <Badge
                variant={eventStatusColors[event.status] || "default"}
                className={eventStatusExtraClasses[event.status]}
              >
                {EVENT_STATUS_LABELS[event.status] || event.status}
              </Badge>
              <Badge variant="outline" className="text-xs font-normal">
                {event.has_multiple_sessions || sessions.length > 1 ? "Múltiples sesiones" : "Sesión única"}
              </Badge>
              {event.is_public !== false ? (
                <Badge variant="outline" className="inline-flex items-center gap-1 text-xs font-normal">
                  <Globe className="h-3 w-3" />
                  Público general
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 text-xs font-normal border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                >
                  <Lock className="h-3 w-3" />
                  Solo:{" "}
                  {event.allowed_member_statuses && event.allowed_member_statuses.length > 0
                    ? event.allowed_member_statuses
                        .map((st) => MEMBER_STATUS_LABELS[st] || st)
                        .join(", ")
                    : "Miembros seleccionados"}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">
              {event.ministry_name || event.ministry || "Sin ministerio asignado"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canUpdateEvent && (
            <Button variant="outline" onClick={() => setIsEditEventModalOpen(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </Button>
          )}

          {(() => {
            const availableTransitions = canUpdateEvent
              ? getAvailableStatusTransitions(event.status)
              : []
            const hasTransitions = availableTransitions.length > 0

            if (!hasTransitions && !canDeleteEvent) return null

            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Más opciones del evento">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {availableTransitions.map((nextStatus) => {
                    const config =
                      nextStatus === "ACTIVO"
                        ? {
                            label: "Publicar Evento",
                            icon: PlayCircle,
                            className:
                              "text-emerald-600 focus:text-emerald-600 dark:text-emerald-400",
                          }
                        : {
                            label: "Cancelar Evento",
                            icon: XCircle,
                            className:
                              "text-amber-600 focus:text-amber-600 dark:text-amber-500 dark:focus:text-amber-500",
                          }
                    const Icon = config.icon
                    return (
                      <DropdownMenuItem
                        key={nextStatus}
                        onClick={() => handleQuickStatusChange(nextStatus)}
                        className={config.className}
                      >
                        <Icon className="h-4 w-4 mr-2" />
                        {config.label}
                      </DropdownMenuItem>
                    )
                  })}

                  {hasTransitions && canDeleteEvent && <DropdownMenuSeparator />}

                  {canDeleteEvent && (
                    <DropdownMenuItem
                      onClick={() => setIsDeleteDialogOpen(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Eliminar Evento
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )
          })()}
        </div>
      </div>

      <Tabs
        value={!event.has_price && activeTab === "financial" ? "details" : activeTab}
        onValueChange={setActiveTab}
      >
        <TabsList
          className={`grid w-full grid-cols-2 ${event.has_price ? "sm:grid-cols-6" : "sm:grid-cols-5"} h-auto`}
        >
          <TabsTrigger value="details">Detalles</TabsTrigger>
          <TabsTrigger value="sessions">Sesiones ({sessions.length})</TabsTrigger>
          <TabsTrigger value="attendees">Asistentes ({attendees.length})</TabsTrigger>
          {event.has_price && <TabsTrigger value="financial">Reporte Financiero</TabsTrigger>}
          <TabsTrigger value="reminders">Recordatorios</TabsTrigger>
          <TabsTrigger value="scanner">Escanear QR</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Información del Evento</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {(event.image_url || event.imageUrl) && (
                <div className="rounded-lg overflow-hidden border bg-muted/20">
                  <img
                    src={event.image_url || event.imageUrl || ""}
                    alt={`Imagen promocional de ${event.title}`}
                    className="w-full max-h-72 object-cover"
                  />
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2">
                  <Label className="text-muted-foreground">Descripción</Label>
                  <p className="whitespace-pre-line">{event.description}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Ubicación</Label>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <p>{event.location}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Responsable</Label>
                  <p>{event.responsible_email || event.responsible || "No asignado"}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Ministerio</Label>
                  <p>{event.ministry_name || event.ministry || "Sin ministerio asignado"}</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Capacidad Máxima</Label>
                  <p>{event.max_capacity ? `${event.max_capacity} asistentes` : "Sin límite"}</p>
                </div>
                {(event.has_price || event.hasPrice) && (
                  <div className="space-y-2">
                    <Label className="text-muted-foreground">Precio por Asistente</Label>
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <p>${Number(event.price || 0).toLocaleString("es-CO")}</p>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Total Sesiones</Label>
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    <p>{sessions.length} sesiones programadas</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Audiencia</Label>
                  <div className="flex items-center gap-2">
                    {event.is_public !== false ? (
                      <Badge variant="outline" className="inline-flex items-center gap-1 font-normal">
                        <Globe className="h-3.5 w-3.5" />
                        Público general
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="inline-flex items-center gap-1 font-normal border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Solo:{" "}
                        {event.allowed_member_statuses && event.allowed_member_statuses.length > 0
                          ? event.allowed_member_statuses
                              .map((st) => MEMBER_STATUS_LABELS[st] || st)
                              .join(", ")
                          : "Miembros seleccionados"}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Registrados</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalRegistered}</div>
                <p className="text-xs text-muted-foreground">Asistentes inscritos al evento</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Confirmados / Asistieron</CardTitle>
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{confirmedCount}</div>
                <p className="text-xs text-muted-foreground">Inscripción confirmada</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pendientes</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{pendingCount}</div>
                <p className="text-xs text-muted-foreground">Registrados sin confirmar</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <EventSessionsTab
            eventId={event.id}
            sessions={sessions}
            loading={loadingSessions}
            defaultVenueId={event.venue_id ?? null}
            defaultLocation={event.location}
            defaultCapacity={event.max_capacity}
            defaultIsPublic={event.is_public ?? true}
            defaultAllowedStatuses={event.allowed_member_statuses ?? null}
            canManage={canUpdateEvent}
            onCreate={handleCreateSession}
            onUpdate={handleUpdateSession}
            onDelete={handleDeleteSession}
          />
        </TabsContent>

        <TabsContent value="attendees" className="space-y-4">
          <EventAttendeesTab
            event={event}
            attendees={attendees}
            sessionsCount={sessions.length}
            loading={loadingAttendees}
            canManage={canManageAttendance}
            onRegisterAttendee={handleRegisterAttendee}
            onDeleteAttendee={handleDeleteAttendee}
            onRegisterPayment={registerPayment}
            onShowQR={handleShowQR}
          />
        </TabsContent>

        {event.has_price && (
          <TabsContent value="financial" className="space-y-4">
            <EventFinancialTab
              event={event}
              attendees={attendees}
              summary={financialSummary}
              loading={loadingAttendees}
            />
          </TabsContent>
        )}

        <TabsContent value="reminders" className="space-y-4">
          <EventRemindersTab
            event={event}
            sessions={sessions}
            canManage={canUpdateEvent}
          />
        </TabsContent>

        <TabsContent value="scanner" className="space-y-4">
          <EventScannerTab
            eventId={event.id}
            sessions={sessions}
            canManage={canManageAttendance}
            onCheckInSuccess={handleCheckInSuccess}
          />
        </TabsContent>
      </Tabs>

      <AttendeeQrDialog
        open={isQRModalOpen}
        onOpenChange={setIsQRModalOpen}
        eventId={event.id}
        attendee={qrAttendee}
      />

      <EditEventDialog
        open={isEditEventModalOpen}
        onOpenChange={setIsEditEventModalOpen}
        event={event}
        onSubmit={handleUpdateEvent}
      />

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este evento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará el evento &quot;{event.title}&quot;. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteEvent}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
