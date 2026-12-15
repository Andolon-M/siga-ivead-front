import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Badge } from "@/shared/components/ui/badge"
import {
  ArrowLeft,
  Bell,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  ListMusic,
  Pencil,
  Trash2,
  FileText,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { meetingsService } from "../services/meetings.service"
import { useRequiredRoles } from "../hooks/use-roles"
import { useSessionAssignments, useRolesComplete } from "../hooks/use-assignments"
import { CreateRoleDialog } from "../components/create-role-dialog"
import { RolesTable } from "../components/roles-table"
import { AssignMemberDialog } from "../components/assign-member-dialog"
import { AssignmentsTable } from "../components/assignments-table"
import { SessionSongsTab } from "../components/session-songs-tab"
import { SessionRemindersTab } from "../components/session-reminders-tab"
import { EditSessionDialog } from "../components/edit-session-dialog"
import { extractDateOnly, formatTimeFromISO } from "@/shared/lib/date-utils"
import { getApiErrorMessage } from "../lib/session-time.utils"
import type {
  MeetingSession,
  CreateRequiredRoleRequest,
  CreateAssignmentRequest,
  UpdateSessionRequest,
} from "../types"

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [session, setSession] = useState<MeetingSession | null>(null)
  const [isLoadingSession, setIsLoadingSession] = useState(true)
  const [isCreateRoleOpen, setIsCreateRoleOpen] = useState(false)
  const [isAssignMemberOpen, setIsAssignMemberOpen] = useState(false)
  const [isEditSessionOpen, setIsEditSessionOpen] = useState(false)

  const recurringMeetingId = session?.recurring_meeting_id ?? session?.recurring_meetings?.id

  const { roles, createRole, deleteRole } = useRequiredRoles(recurringMeetingId)
  const {
    assignments,
    createAssignment,
    deleteAssignment,
  } = useSessionAssignments(id)
  const { isComplete, refetch: refetchRolesComplete } = useRolesComplete(id)

  useEffect(() => {
    if (id) {
      fetchSession()
    }
  }, [id])

  const fetchSession = async () => {
    if (!id) return
    try {
      setIsLoadingSession(true)
      const data = await meetingsService.getSessionById(id)
      setSession(data)
    } catch (error) {
      console.error("Error al cargar sesión:", error)
      toast.error(getApiErrorMessage(error, "Error al cargar la sesión"))
    } finally {
      setIsLoadingSession(false)
    }
  }

  const handleUpdateSession = async (sessionId: string, data: UpdateSessionRequest) => {
    await meetingsService.updateSession(sessionId, data)
    await fetchSession()
  }

  const handleDeleteSession = async () => {
    if (!session) return
    if (!confirm("¿Eliminar esta sesión del calendario? Esta acción no se puede deshacer.")) {
      return
    }
    try {
      await meetingsService.deleteSession(session.id)
      toast.success("Sesión eliminada exitosamente")
      navigate("/admin/services")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Error al eliminar la sesión"))
    }
  }

  const handleCreateRole = async (data: CreateRequiredRoleRequest) => {
    await createRole(data)
    await refetchRolesComplete()
    setIsCreateRoleOpen(false)
    toast.success("Rol agregado exitosamente")
  }

  const handleAssignMember = async (data: CreateAssignmentRequest) => {
    await createAssignment(data)
    await refetchRolesComplete()
    setIsAssignMemberOpen(false)
    toast.success("Miembro asignado exitosamente")
  }

  const handleDeleteRole = async (roleId: string) => {
    if (
      confirm(
        "¿Eliminar este rol? También se eliminarán las asignaciones existentes vinculadas a este rol."
      )
    ) {
      try {
        await deleteRole(roleId)
        await refetchRolesComplete()
        toast.success("Rol eliminado")
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Error al eliminar el rol"))
      }
    }
  }

  const handleDeleteAssignment = async (assignmentId: string) => {
    if (confirm("¿Eliminar esta asignación?")) {
      try {
        await deleteAssignment(assignmentId)
        await refetchRolesComplete()
        toast.success("Asignación eliminada")
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Error al eliminar la asignación"))
      }
    }
  }

  if (isLoadingSession) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Cargando sesión...</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Sesión no encontrada</p>
        <Button onClick={() => navigate("/admin/services")} className="mt-4">
          Volver a Cultos
        </Button>
      </div>
    )
  }

  const meeting = session.recurring_meetings
  const dateStr = extractDateOnly(session.session_date)
  const timeStr = formatTimeFromISO(session.start_time)
  const endTimeStr = formatTimeFromISO(session.end_time)
  const formattedDate = dateStr
    ? format(new Date(dateStr + "T12:00:00"), "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })
    : ""

  const durationMinutes = (() => {
    const diff = Math.round(
      (new Date(session.end_time).getTime() - new Date(session.start_time).getTime()) / 60_000
    )
    return diff > 0 ? diff : (meeting?.duration_minutes ?? 0)
  })()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/services")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold truncate">
              {meeting?.name ?? "Sesión"}{" "}
              {(session.special_type || session.is_santa_cena) && (
                <span
                  className="text-primary text-lg sm:text-2xl"
                  style={
                    session.special_type?.badge_color
                      ? { color: session.special_type.badge_color }
                      : undefined
                  }
                >
                  • {session.special_type?.name || "Santa Cena"}
                </span>
              )}
            </h1>
            <p className="text-muted-foreground capitalize">{formattedDate}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isComplete ? (
            <Badge variant="default" className="gap-1">
              <CheckCircle2 className="h-3 w-3" />
              Roles completos
            </Badge>
          ) : (
            <Badge variant="secondary">Roles incompletos</Badge>
          )}
          <Badge variant="outline">{session.status}</Badge>
          <Button variant="outline" size="sm" onClick={() => setIsEditSessionOpen(true)}>
            <Pencil className="h-4 w-4 mr-1.5" />
            Editar
          </Button>
          <Button variant="ghost" size="icon" onClick={handleDeleteSession} title="Eliminar sesión">
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle>Información de la Sesión</CardTitle>
          {meeting?.description && (
            <p className="text-sm text-muted-foreground">{meeting.description}</p>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground shrink-0" />
              <div>
                <p className="text-sm font-medium">Fecha</p>
                <p className="text-sm text-muted-foreground capitalize">{formattedDate}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-muted-foreground shrink-0" />
              <div>
                <p className="text-sm font-medium">Horario</p>
                <p className="text-sm text-muted-foreground">
                  {timeStr} - {endTimeStr} (
                  {(() => {
                    const h = Math.floor(durationMinutes / 60)
                    const m = durationMinutes % 60
                    if (h > 0 && m > 0) return `${h}h ${m}m`
                    if (h > 0) return `${h} ${h === 1 ? "hora" : "horas"}`
                    return `${durationMinutes} min`
                  })()}
                  )
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground shrink-0" />
              <div>
                <p className="text-sm font-medium">Ubicación</p>
                <p className="text-sm text-muted-foreground">
                  {meeting?.location || "Sin ubicación"}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span>{assignments.length} asignaciones</span>
            </div>
            {session.actual_attendance !== null && session.actual_attendance !== undefined && (
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>
                  Asistencia real:{" "}
                  <strong className="text-foreground">{session.actual_attendance}</strong>
                </span>
              </div>
            )}
            {session.notes && (
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <span>{session.notes}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="songs" className="space-y-4">
        <TabsList>
          <TabsTrigger value="songs" className="gap-2">
            <ListMusic className="h-4 w-4" />
            Repertorio de Alabanza
          </TabsTrigger>
          <TabsTrigger value="assignments">Asignaciones</TabsTrigger>
          <TabsTrigger value="roles">Roles Requeridos</TabsTrigger>
          {session.special_type || session.is_santa_cena ? (
            <TabsTrigger value="reminders" className="gap-2">
              <Bell className="h-4 w-4" />
              Recordatorios
            </TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="songs" className="space-y-4">
          <SessionSongsTab
            sessionId={id!}
            sessionName={meeting?.name}
            sessionDate={formattedDate}
          />
        </TabsContent>

        {session.special_type || session.is_santa_cena ? (
          <TabsContent value="reminders" className="space-y-4">
            <SessionRemindersTab
              session={session}
              formattedDate={formattedDate}
              timeStr={timeStr}
            />
          </TabsContent>
        ) : null}

        <TabsContent value="assignments" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Asignaciones de Servicio</h2>
              <p className="text-sm text-muted-foreground">
                Miembros asignados a roles en esta sesión
              </p>
            </div>
            <Button
              onClick={() => setIsAssignMemberOpen(true)}
              disabled={roles.length === 0 || !recurringMeetingId}
            >
              <Plus className="h-4 w-4 mr-2" />
              Asignar Miembro
            </Button>
          </div>
          <AssignmentsTable
            assignments={assignments}
            onDelete={handleDeleteAssignment}
          />
        </TabsContent>

        <TabsContent value="roles" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Roles Requeridos</h2>
              <p className="text-sm text-muted-foreground">
                Define qué roles se necesitan para esta reunión
              </p>
            </div>
            <Button onClick={() => setIsCreateRoleOpen(true)} disabled={!recurringMeetingId}>
              <Plus className="h-4 w-4 mr-2" />
              Agregar Rol
            </Button>
          </div>
          <RolesTable roles={roles} onDelete={handleDeleteRole} />
          <p className="text-xs text-muted-foreground">
            Los roles se aplican a todas las sesiones de esta reunión
          </p>
        </TabsContent>
      </Tabs>

      {/* Modales */}
      <CreateRoleDialog
        open={isCreateRoleOpen}
        onOpenChange={setIsCreateRoleOpen}
        onSubmit={handleCreateRole}
      />

      <AssignMemberDialog
        open={isAssignMemberOpen}
        onOpenChange={setIsAssignMemberOpen}
        roles={roles}
        onSubmit={handleAssignMember}
      />

      <EditSessionDialog
        open={isEditSessionOpen}
        onOpenChange={setIsEditSessionOpen}
        session={session}
        onSubmit={handleUpdateSession}
      />
    </div>
  )
}
