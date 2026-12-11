import { useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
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
} from "lucide-react"
import { usePermission } from "@/shared/hooks/use-permission"
import { useEvent } from "../hooks/use-event"
import { useEventSessions } from "../hooks/use-event-sessions"
import { useEventAttendees } from "../hooks/use-event-attendees"
import { EditEventDialog } from "../components/edit-event-dialog"
import { EventSessionsTab } from "../components/event-sessions-tab"
import { EventAttendeesTab } from "../components/event-attendees-tab"
import { EventFinancialTab } from "../components/event-financial-tab"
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

const eventStatusColors: Record<EventStatus, "secondary" | "default" | "outline" | "destructive"> = {
  PLANIFICADO: "secondary",
  ACTIVO: "default",
  FINALIZADO: "outline",
  CANCELADO: "destructive",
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
    await createSession(data)
    await refetchEvent()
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
              <Badge variant={eventStatusColors[event.status] || "default"}>
                {event.status}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {event.ministry_name || event.ministry || "Sin ministerio asignado"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canUpdateEvent && event.status === "PLANIFICADO" && (
            <>
              <Button
                variant="outline"
                className="text-emerald-600 border-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                onClick={() => handleQuickStatusChange("ACTIVO")}
              >
                <PlayCircle className="h-4 w-4 mr-2" />
                Iniciar Evento
              </Button>
              <Button
                variant="outline"
                className="text-destructive border-destructive hover:bg-destructive/10"
                onClick={() => handleQuickStatusChange("CANCELADO")}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Cancelar Evento
              </Button>
            </>
          )}

          {canUpdateEvent && event.status === "ACTIVO" && (
            <>
              <Button
                variant="outline"
                className="text-blue-600 border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/20"
                onClick={() => handleQuickStatusChange("FINALIZADO")}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Finalizar Evento
              </Button>
              <Button
                variant="outline"
                className="text-destructive border-destructive hover:bg-destructive/10"
                onClick={() => handleQuickStatusChange("CANCELADO")}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Cancelar Evento
              </Button>
            </>
          )}

          {canUpdateEvent && (
            <Button variant="outline" onClick={() => setIsEditEventModalOpen(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </Button>
          )}

          {canDeleteEvent && (
            <Button
              variant="outline"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => setIsDeleteDialogOpen(true)}
              title="Eliminar evento"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto">
          <TabsTrigger value="details">Detalles</TabsTrigger>
          <TabsTrigger value="sessions">Sesiones ({sessions.length})</TabsTrigger>
          <TabsTrigger value="attendees">Asistentes ({attendees.length})</TabsTrigger>
          <TabsTrigger value="financial">Reporte Financiero</TabsTrigger>
          <TabsTrigger value="scanner">Escanear QR</TabsTrigger>
        </TabsList>

        <TabsContent value="details" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Información del Evento</CardTitle>
                {canUpdateEvent && (
                  <Button variant="outline" onClick={() => setIsEditEventModalOpen(true)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Editar
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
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
            defaultLocation={event.location}
            defaultCapacity={event.max_capacity}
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

        <TabsContent value="financial" className="space-y-4">
          <EventFinancialTab
            event={event}
            attendees={attendees}
            summary={financialSummary}
            loading={loadingAttendees}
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
