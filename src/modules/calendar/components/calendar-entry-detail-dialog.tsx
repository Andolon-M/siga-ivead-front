import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { format, isSameDay } from "date-fns"
import { es } from "date-fns/locale"
import {
  AlertTriangle,
  Calendar,
  Church,
  Clock,
  ExternalLink,
  Eye,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Lock,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react"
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
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert"
import { cn } from "@/shared/lib/utils"
import { calendarService } from "../services/calendar.service"
import {
  BLOCKING_LEVEL_DESCRIPTIONS,
  BLOCKING_LEVEL_LABELS,
  CALENDAR_STATUS_LABELS,
  MEMBER_STATUS_LABELS,
  SOURCE_TYPE_SINGULAR_LABELS,
  VISIBILITY_LABELS,
  type CalendarBlockingLevel,
  type CalendarEntry,
  type CalendarEventStatus,
  type CalendarSourceType,
} from "../types"

interface CalendarEntryDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry: CalendarEntry | null
  onSelectEntry?: (entryId: string) => void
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
  onSelectEntry,
}: CalendarEntryDetailDialogProps) {
  const navigate = useNavigate()
  const [detail, setDetail] = useState<CalendarEntry | null>(entry)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setDetail(entry)
    setImageFailed(false)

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

  if (!detail) return null

  const { dateLabel, timeLabel } = formatEntryDateRange(detail.start_at, detail.end_at)
  const originRoute = getOriginRoute(detail)
  const customBadgeColor = isValidHexColor(detail.badge_color) ? detail.badge_color.trim() : null
  const locationText =
    detail.venue?.name ||
    detail.external_location ||
    "Ubicación por definir"

  const handleGoToOrigin = () => {
    if (!originRoute) return
    onOpenChange(false)
    navigate(originRoute)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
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
                  {detail.expected_attendees !== null && detail.expected_attendees !== undefined && (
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

          {/* Ministerio */}
          {detail.ministry && (
            <div className="flex items-center gap-3 rounded-lg border p-3 bg-card text-sm">
              <Church className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Ministerio responsable</p>
                <p className="font-medium">{detail.ministry.name}</p>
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
                        <p className="font-medium text-sm truncate">{detail.linked_entry.title}</p>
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
                            className={cn("shrink-0 text-[11px]", SOURCE_BADGE_CLASSES[child.source_type])}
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

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {originRoute && (
            <Button onClick={handleGoToOrigin}>
              <ExternalLink className="h-4 w-4 mr-2" />
              Ir al módulo de origen
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
