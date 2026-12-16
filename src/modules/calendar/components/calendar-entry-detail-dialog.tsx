import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { format, isSameDay } from "date-fns"
import { es } from "date-fns/locale"
import {
  AlertTriangle,
  Bell,
  Calendar,
  Church,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FlaskConical,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  Video,
} from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance, type ApiResponse } from "@/shared/api"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Separator } from "@/shared/components/ui/separator"
import { testRecipientsService } from "@/modules/settings/services/test-recipients.service"
import { SendTestReminderDialog } from "./send-test-reminder-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { cn } from "@/shared/lib/utils"
import { usePermission } from "@/shared/hooks/use-permission"
import { CalendarAttendancePanel } from "./calendar-attendance-panel"
import { calendarService } from "../services/calendar.service"
import {
  AUDIENCE_TARGET_TYPE_LABELS,
  BLOCKING_LEVEL_DESCRIPTIONS,
  BLOCKING_LEVEL_LABELS,
  CALENDAR_STATUS_LABELS,
  MEMBER_STATUS_LABELS,
  REMINDER_STATUS_LABELS,
  SOURCE_TYPE_SINGULAR_LABELS,
  VISIBILITY_LABELS,
  type CalendarAudienceRule,
  type CalendarBlockingLevel,
  type CalendarEntry,
  type CalendarEventStatus,
  type CalendarSourceType,
  type ReminderStatus,
} from "../types"

interface CalendarEntryDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry: CalendarEntry | null
  manageableMinistryIds?: string[]
  onSelectEntry?: (entryId: string) => void
  onEditEntry?: (entry: CalendarEntry) => void
  onDeleted?: (entryId: string) => void
  onEntryUpdated?: () => void
}

const SOURCE_BADGE_CLASSES: Record<CalendarSourceType, string> = {
  CULTO:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800",
  EVENTO:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
  VOLUNTARIADO:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800",
  REUNION_INTERNA:
    "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800",
}

const STATUS_BADGE_CLASSES: Record<CalendarEventStatus, string> = {
  PLANIFICADO:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  ACTIVO:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  EN_CURSO:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  FINALIZADO:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  CANCELADO:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
}

const BLOCKING_BADGE_CLASSES: Record<CalendarBlockingLevel, string> = {
  EXCLUSIVO:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  ESPACIO_COMPLETO:
    "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
  COMPARTIDO:
    "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  INFORMATIVO:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
}

const REMINDER_STATUS_BADGE_CLASSES: Record<ReminderStatus, string> = {
  PENDIENTE:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  PROCESANDO:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  ENVIADO:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  FALLIDO:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  CANCELADO:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
}

function formatReminderOffsetShort(minutes: number): string {
  if (minutes === 0) return "Al inicio"
  if (minutes < 60) return `${minutes} min antes`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) return `${hours} h antes`
  return `${hours} h ${mins} min antes`
}

function isValidHexColor(color: string | null | undefined): color is string {
  return Boolean(color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color.trim()))
}

function getContrastTextColor(hex: string): string {
  const normalized = hex.trim().replace("#", "")
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : normalized.slice(0, 6)
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? "#0f172a" : "#ffffff"
}

function formatEntryDateRange(startIso: string, endIso: string): {
  dateLabel: string
  timeLabel: string
} {
  const start = new Date(startIso)
  const end = new Date(endIso)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { dateLabel: "Fecha por definir", timeLabel: "" }
  }

  if (isSameDay(start, end)) {
    const rawDate = format(start, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })
    return {
      dateLabel: rawDate.charAt(0).toUpperCase() + rawDate.slice(1),
      timeLabel: `${format(start, "HH:mm", { locale: es })} – ${format(end, "HH:mm", { locale: es })}`,
    }
  }

  return {
    dateLabel: `${format(start, "d MMM yyyy, HH:mm", { locale: es })} — ${format(end, "d MMM yyyy, HH:mm", { locale: es })}`,
    timeLabel: "Actividad de múltiples días",
  }
}

function getOriginRoute(entry: CalendarEntry): string | null {
  switch (entry.source_type) {
    case "CULTO":
      return entry.source_id
        ? `/admin/services/session/${entry.source_id}`
        : "/admin/services"
    case "EVENTO":
      return entry.event_id ? `/admin/events/${entry.event_id}` : "/admin/events"
    case "VOLUNTARIADO":
      return "/admin/volunteers"
    case "REUNION_INTERNA":
    default:
      return null
  }
}

export function CalendarEntryDetailDialog({
  open,
  onOpenChange,
  entry,
  manageableMinistryIds = [],
  onSelectEntry,
  onEditEntry,
  onDeleted,
  onEntryUpdated,
}: CalendarEntryDetailDialogProps) {
  const navigate = useNavigate()
  const canManageAll = usePermission("calendar", "manage_all")
  const canManageMinistry = usePermission("calendar", "manage_ministry")

  const [detail, setDetail] = useState<CalendarEntry | null>(entry)
  const canManageInternalMeeting =
    canManageAll ||
    (canManageMinistry &&
      Boolean(
        detail?.ministry_id &&
          manageableMinistryIds.includes(String(detail.ministry_id))
      ))
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const [activeTab, setActiveTab] = useState<"details" | "attendance">("details")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [audienceLabels, setAudienceLabels] = useState<Record<string, string>>({})
  const [testingReminder, setTestingReminder] = useState<{
    notification_key: string
    offset_minutes: number
    media_url?: string | null
  } | null>(null)
  const [generatingMeet, setGeneratingMeet] = useState(false)

  const handleGenerateMeet = async () => {
    if (!detail) return
    try {
      setGeneratingMeet(true)
      const res = await axiosInstance.post<
        ApiResponse<{ entry_id: string; meet_link: string; google_event_id: string }>
      >(API_ENDPOINTS.CALENDAR.ENTRY_GENERATE_MEET(detail.id))
      const newLink = res.data?.data?.meet_link
      if (newLink) {
        const updated = {
          ...detail,
          meet_link: newLink,
          google_event_id: res.data.data.google_event_id,
        }
        setDetail(updated)
        onEntryUpdated?.()
        toast.success("Enlace de Google Meet generado exitosamente")
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          "No se pudo generar el enlace de Google Meet"
      )
    } finally {
      setGeneratingMeet(false)
    }
  }

  useEffect(() => {
    setDetail(entry)
    setImageFailed(false)
    setActiveTab("details")
    setDeleteDialogOpen(false)

    if (!open || !entry?.id) return

    let active = true
    const loadDetail = async () => {
      try {
        setLoadingDetail(true)
        const fullEntry = await calendarService.getEntryById(entry.id)
        if (!active) return
        setDetail((prev) => ({
          ...fullEntry,
          event_id: fullEntry.event_id ?? prev?.event_id ?? null,
        }))
      } catch (err) {
        console.error("Error al cargar el detalle de la entrada:", err)
      } finally {
        if (active) setLoadingDetail(false)
      }
    }

    loadDetail()
    return () => {
      active = false
    }
  }, [open, entry])

  // Resolver nombres legibles para las reglas de audiencia configuradas
  useEffect(() => {
    const rules = detail?.audience_rules ?? []
    if (!open || rules.length === 0) return

    let active = true
    const resolveLabels = async () => {
      const nextMap: Record<string, string> = {}
      const needsMeta = rules.some(
        (r) =>
          (r.target_type === "MINISTRY" ||
            r.target_type === "MINISTRY_ROLE" ||
            r.target_type === "SYSTEM_ROLE") &&
          !r.label
      )
      const memberIds = rules
        .filter((r) => r.target_type === "MEMBER" && !r.label)
        .map((r) => r.target_value)

      const [metaRes, membersRes] = await Promise.allSettled([
        needsMeta ? calendarService.getMeta() : Promise.resolve(null),
        memberIds.length > 0
          ? calendarService.lookupMembers({ ids: memberIds })
          : Promise.resolve([]),
      ])

      if (!active) return

      if (metaRes.status === "fulfilled" && metaRes.value) {
        metaRes.value.ministries.forEach((m) => {
          nextMap[`MINISTRY:${m.id}`] = m.name
        })
        metaRes.value.ministry_roles.forEach((mr) => {
          nextMap[`MINISTRY_ROLE:${mr.id}`] = mr.ministry?.name
            ? `${mr.name} (${mr.ministry.name})`
            : mr.name
        })
        metaRes.value.system_roles.forEach((sr) => {
          nextMap[`SYSTEM_ROLE:${sr.id}`] = sr.name
        })
      }

      if (membersRes.status === "fulfilled" && Array.isArray(membersRes.value)) {
        membersRes.value.forEach((m) => {
          const fullName = `${m.name ?? ""} ${m.last_name ?? ""}`.trim()
          nextMap[`MEMBER:${m.id}`] = m.dni_user
            ? `${fullName} (${m.dni_user})`
            : fullName || `Miembro #${m.id}`
        })
      }

      if (Object.keys(nextMap).length > 0) {
        setAudienceLabels((prev) => ({ ...prev, ...nextMap }))
      }
    }

    void resolveLabels()
    return () => {
      active = false
    }
  }, [open, detail?.audience_rules])

  if (!detail) return null

  const isInternalMeeting = detail.source_type === "REUNION_INTERNA"
  const { dateLabel, timeLabel } = formatEntryDateRange(detail.start_at, detail.end_at)
  const originRoute = getOriginRoute(detail)
  const customBadgeColor = isValidHexColor(detail.badge_color) ? detail.badge_color.trim() : null
  const locationText =
    detail.venue?.name ||
    detail.external_location ||
    "Ubicación por definir"

  const getAudienceRuleLabel = (rule: CalendarAudienceRule): string => {
    if (rule.label) return rule.label
    if (rule.target_type === "MEMBER_STATUS") {
      return MEMBER_STATUS_LABELS[rule.target_value] ?? rule.target_value
    }
    return (
      audienceLabels[`${rule.target_type}:${rule.target_value}`] ??
      `#${rule.target_value}`
    )
  }

  const handleGoToOrigin = () => {
    if (!originRoute) return
    onOpenChange(false)
    navigate(originRoute)
  }

  const handleDeleteConfirm = async () => {
    try {
      setDeleting(true)
      await calendarService.deleteEntry(detail.id)
      setDeleteDialogOpen(false)
      onOpenChange(false)
      onDeleted?.(detail.id)
    } catch (err) {
      console.error("Error al eliminar reunión interna:", err)
    } finally {
      setDeleting(false)
    }
  }

  const detailsContent = (
    <div className="space-y-5 py-1">
      {detail.image_url && !imageFailed && (
        <div className="overflow-hidden rounded-lg border bg-muted/30">
          <img
            src={detail.image_url}
            alt={detail.title}
            onError={() => setImageFailed(true)}
            className="w-full max-h-56 object-cover"
          />
        </div>
      )}

      {detail.conflict_override_reason && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="text-sm font-semibold">
            Excepción de conflicto registrada
          </AlertTitle>
          <AlertDescription className="text-xs sm:text-sm space-y-1">
            <p>{detail.conflict_override_reason}</p>
            {detail.override_user?.email && (
              <p className="text-amber-800/80 dark:text-amber-200/80">
                Autorizado por: {detail.override_user.email}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        {/* Fecha y horario */}
        <div className="flex items-start gap-3 rounded-lg border p-3 bg-card">
          <Calendar className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-muted-foreground">Horario</p>
            <p className="font-medium text-foreground">{dateLabel}</p>
            {timeLabel && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {timeLabel}
              </p>
            )}
          </div>
        </div>

        {/* Espacio o ubicación externa */}
        <div className="flex items-start gap-3 rounded-lg border p-3 bg-card">
          <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-muted-foreground">
              {detail.venue ? "Espacio reservado" : "Ubicación externa"}
            </p>
            <p className="font-medium text-foreground break-words">{locationText}</p>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {detail.venue?.is_virtual && <span>Espacio virtual</span>}
              {detail.venue?.capacity !== null && detail.venue?.capacity !== undefined && (
                <span>Capacidad: {detail.venue.capacity}</span>
              )}
              {detail.expected_attendees !== null &&
                detail.expected_attendees !== undefined && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    Aforo esperado: {detail.expected_attendees}
                  </span>
                )}
            </div>
          </div>
        </div>

        {/* Nivel de bloqueo */}
        <div className="flex items-start gap-3 rounded-lg border p-3 bg-card">
          <ShieldAlert className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Nivel de bloqueo</p>
            <Badge
              variant="outline"
              className={cn("font-medium", BLOCKING_BADGE_CLASSES[detail.blocking_level])}
            >
              {BLOCKING_LEVEL_LABELS[detail.blocking_level]}
            </Badge>
            <p className="text-xs text-muted-foreground">
              {BLOCKING_LEVEL_DESCRIPTIONS[detail.blocking_level]}
            </p>
          </div>
        </div>

        {/* Visibilidad */}
        <div className="flex items-start gap-3 rounded-lg border p-3 bg-card">
          {detail.visibility === "PUBLICA" ? (
            <Globe className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          ) : (
            <Lock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Visibilidad</p>
            <div className="flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium">{VISIBILITY_LABELS[detail.visibility]}</span>
            </div>
            {detail.visibility === "RESTRINGIDA" &&
              detail.allowed_member_statuses &&
              detail.allowed_member_statuses.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {detail.allowed_member_statuses.map((st) => (
                    <Badge key={st} variant="secondary" className="text-[11px] px-1.5 py-0">
                      {MEMBER_STATUS_LABELS[st] ?? st}
                    </Badge>
                  ))}
                </div>
              )}
          </div>
        </div>
      </div>

      {/* Enlace de Google Meet (actividades virtuales) */}
      {(detail.meet_link || detail.venue?.is_virtual) && (
        <div className="rounded-lg border p-3 bg-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Video className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">
                Videollamada (Google Meet)
              </p>
              {detail.meet_link ? (
                <a
                  href={detail.meet_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-primary hover:underline break-all"
                >
                  {detail.meet_link}
                </a>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Aún no tiene enlace de Google Meet generado.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {detail.meet_link ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  onClick={() => {
                    void navigator.clipboard?.writeText(detail.meet_link!)
                    toast.success("Enlace de Google Meet copiado")
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar
                </Button>
                <Button type="button" size="sm" className="h-8 text-xs gap-1" asChild>
                  <a
                    href={detail.meet_link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Unirse
                  </a>
                </Button>
              </>
            ) : canManageInternalMeeting ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                disabled={generatingMeet}
                onClick={() => void handleGenerateMeet()}
              >
                {generatingMeet ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Video className="h-3.5 w-3.5 text-primary" />
                )}
                Generar enlace Meet
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {/* Ministerio */}
      {detail.ministry && (
        <div className="flex items-center gap-3 rounded-lg border p-3 bg-card text-sm">
          <Church className="h-4 w-4 text-primary shrink-0" />
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Ministerio responsable
            </p>
            <p className="font-medium">{detail.ministry.name}</p>
          </div>
        </div>
      )}

      {/* Reglas de audiencia configuradas */}
      {detail.audience_rules && detail.audience_rules.length > 0 && (
        <div className="rounded-lg border p-3 bg-card space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-primary" />
              Audiencia convocada ({detail.audience_rules.length}{" "}
              {detail.audience_rules.length === 1 ? "regla" : "reglas"})
            </p>
            {detail._count?.attendances !== undefined && (
              <Badge variant="secondary" className="text-[11px]">
                {detail._count.attendances} en lista de asistencia
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {detail.audience_rules.map((rule) => (
              <Badge
                key={rule.id ?? `${rule.target_type}:${rule.target_value}`}
                variant="secondary"
                className="text-xs font-normal gap-1"
              >
                <span className="font-semibold">
                  {AUDIENCE_TARGET_TYPE_LABELS[rule.target_type] ?? rule.target_type}:
                </span>
                <span>{getAudienceRuleLabel(rule)}</span>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Recordatorios automáticos */}
      {detail.reminders && detail.reminders.length > 0 && (
        <div className="rounded-lg border p-3 bg-card space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-primary" />
              Recordatorios automáticos
            </p>
            <Badge variant="secondary" className="text-[11px]">
              {detail.reminders.length}{" "}
              {detail.reminders.length === 1 ? "programado" : "programados"}
            </Badge>
          </div>
          <div className="space-y-2">
            {detail.reminders.map((rem) => {
              const logCount = rem._count?.logs ?? 0
              const sentAtFormatted =
                rem.sent_at && !Number.isNaN(new Date(rem.sent_at).getTime())
                  ? format(new Date(rem.sent_at), "d MMM yyyy, HH:mm", { locale: es })
                  : null

              return (
                <div
                  key={rem.id}
                  className="rounded-md border bg-muted/20 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-sm font-medium">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        {formatReminderOffsetShort(rem.offset_minutes)}
                      </span>
                      <code className="text-[11px] font-mono bg-muted px-1.5 py-0.5 rounded">
                        {rem.notification_key}
                      </code>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {sentAtFormatted && <span>Enviado: {sentAtFormatted}</span>}
                      <span>
                        {rem.status === "PENDIENTE" && logCount === 0
                          ? "Pendiente de envío (destinatarios se calculan al enviarse)"
                          : rem.status === "CANCELADO" && logCount === 0
                            ? "Cancelado antes de enviarse"
                            : `${logCount} ${logCount === 1 ? "envío registrado" : "envíos registrados"}`}
                      </span>
                    </div>
                    {rem.last_error && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 break-words">
                        {rem.last_error}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    {canManageInternalMeeting && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          setTestingReminder({
                            notification_key: rem.notification_key,
                            offset_minutes: rem.offset_minutes,
                            media_url: (rem as { media_url?: string | null }).media_url ?? null,
                          })
                        }
                        title="Enviar un mensaje de prueba por WhatsApp con este recordatorio"
                      >
                        <FlaskConical className="h-3.5 w-3.5 mr-1 text-primary" />
                        Probar
                      </Button>
                    )}
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[11px] font-medium",
                        REMINDER_STATUS_BADGE_CLASSES[rem.status]
                      )}
                    >
                      {REMINDER_STATUS_LABELS[rem.status]}
                    </Badge>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Vínculo padre / actividades hijas */}
      {(detail.linked_entry || (detail.child_entries && detail.child_entries.length > 0)) && (
        <>
          <Separator />
          <div className="space-y-3">
            {detail.linked_entry && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Actividad principal vinculada
                </p>
                <button
                  type="button"
                  onClick={() => onSelectEntry?.(detail.linked_entry!.id)}
                  className="w-full text-left rounded-lg border p-3 hover:bg-accent/50 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">
                      {detail.linked_entry.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {SOURCE_TYPE_SINGULAR_LABELS[detail.linked_entry.source_type]} •{" "}
                      {format(new Date(detail.linked_entry.start_at), "d MMM yyyy, HH:mm", {
                        locale: es,
                      })}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-xs">
                    Ver detalle
                  </Badge>
                </button>
              </div>
            )}

            {detail.child_entries && detail.child_entries.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5" />
                  Actividades vinculadas ({detail.child_entries.length})
                </p>
                <div className="space-y-1.5">
                  {detail.child_entries.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => onSelectEntry?.(child.id)}
                      className="w-full text-left rounded-lg border p-2.5 hover:bg-accent/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{child.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {SOURCE_TYPE_SINGULAR_LABELS[child.source_type]} •{" "}
                          {format(new Date(child.start_at), "d MMM yyyy, HH:mm", {
                            locale: es,
                          })}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 text-[11px]",
                          SOURCE_BADGE_CLASSES[child.source_type]
                        )}
                      >
                        {SOURCE_TYPE_SINGULAR_LABELS[child.source_type]}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "max-h-[90vh] overflow-y-auto",
            isInternalMeeting ? "sm:max-w-3xl" : "sm:max-w-2xl"
          )}
        >
          <DialogHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <Badge
                variant="outline"
                className={cn("font-medium", SOURCE_BADGE_CLASSES[detail.source_type])}
              >
                {SOURCE_TYPE_SINGULAR_LABELS[detail.source_type]}
              </Badge>

              {detail.badge_label && (
                <Badge
                  variant="outline"
                  style={
                    customBadgeColor
                      ? {
                          backgroundColor: customBadgeColor,
                          borderColor: customBadgeColor,
                          color: getContrastTextColor(customBadgeColor),
                        }
                      : undefined
                  }
                  className={cn(
                    "font-medium",
                    !customBadgeColor &&
                      "bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500"
                  )}
                >
                  <Sparkles className="h-3 w-3" />
                  {detail.badge_label}
                </Badge>
              )}

              <Badge
                variant="outline"
                className={cn("font-medium", STATUS_BADGE_CLASSES[detail.status])}
              >
                {CALENDAR_STATUS_LABELS[detail.status]}
              </Badge>

              {detail.is_featured_on_landing && (
                <Badge variant="secondary" className="font-medium">
                  Destacado en landing
                </Badge>
              )}

              {loadingDetail && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />
              )}
            </div>

            <DialogTitle className="text-xl leading-snug">{detail.title}</DialogTitle>
            {detail.description ? (
              <DialogDescription className="text-sm text-muted-foreground whitespace-pre-line">
                {detail.description}
              </DialogDescription>
            ) : (
              <DialogDescription className="sr-only">
                Detalle de la actividad del calendario organizacional
              </DialogDescription>
            )}
          </DialogHeader>

          {isInternalMeeting ? (
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as "details" | "attendance")}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="details">Detalles</TabsTrigger>
                <TabsTrigger value="attendance">Asistencia (Manual + QR)</TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="pt-2">
                {detailsContent}
              </TabsContent>

              <TabsContent value="attendance" className="pt-2">
                <CalendarAttendancePanel
                  entry={detail}
                  canManage={canManageInternalMeeting}
                  onAttendanceUpdated={onEntryUpdated}
                />
              </TabsContent>
            </Tabs>
          ) : (
            detailsContent
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {isInternalMeeting && canManageInternalMeeting && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onEditEntry?.(detail)}
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Eliminar
                  </Button>
                </>
              )}

              {originRoute && (
                <Button onClick={handleGoToOrigin}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Ir al módulo de origen
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de eliminación */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar reunión interna?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará la reunión <strong>{detail.title}</strong> y sus
              registros de asistencia asociados. No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleDeleteConfirm()
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sí, eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {testingReminder && detail ? (
        <SendTestReminderDialog
          open={Boolean(testingReminder)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setTestingReminder(null)
          }}
          templateKey={testingReminder.notification_key}
          reminderLabel={formatReminderOffsetShort(testingReminder.offset_minutes)}
          mediaUrl={testingReminder.media_url ?? null}
          onSendTest={(payload) =>
            testRecipientsService.sendCalendarEntryTest(detail.id, payload)
          }
        />
      ) : null}
    </>
  )
}
