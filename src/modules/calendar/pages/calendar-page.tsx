import { useEffect, useMemo, useState } from "react"
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns"
import { es } from "date-fns/locale"
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Church,
  Clock,
  FilterX,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Badge } from "@/shared/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { cn } from "@/shared/lib/utils"
import { usePermission } from "@/shared/hooks/use-permission"
import { toast } from "sonner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { ApartarFechasDialog } from "@/modules/services/components/apartar-fechas-dialog"
import { meetingsService } from "@/modules/services/services/meetings.service"
import type {
  CreateSessionRequest,
  GenerateSessionsRequest,
  RecurringMeeting,
} from "@/modules/services/types"
import { CreateEventDialog } from "@/modules/events/components/create-event-dialog"
import { eventsService } from "@/modules/events/services/events.service"
import type { CreateEventRequest } from "@/modules/events/types"
import { CalendarEntryDetailDialog } from "../components/calendar-entry-detail-dialog"
import { InternalMeetingFormDialog } from "../components/internal-meeting-form-dialog"
import { calendarService } from "../services/calendar.service"
import { useCalendarEntries } from "../hooks/use-calendar"
import {
  BLOCKING_LEVEL_LABELS,
  CALENDAR_STATUS_LABELS,
  SOURCE_TYPE_LABELS,
  SOURCE_TYPE_SINGULAR_LABELS,
  VISIBILITY_LABELS,
  type CalendarEntriesFilters,
  type CalendarEntry,
  type CalendarEventStatus,
  type CalendarMinistryRef,
  type CalendarSourceType,
  type CalendarVenueRef,
  type CalendarViewMode,
} from "../types"

const WEEKDAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

const SOURCE_CHIP_STYLES: Record<CalendarSourceType, string> = {
  CULTO:
    "bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100/80 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800 dark:hover:bg-indigo-950",
  EVENTO:
    "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800 dark:hover:bg-emerald-950",
  VOLUNTARIADO:
    "bg-amber-50 text-amber-950 border-amber-200 hover:bg-amber-100/80 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800 dark:hover:bg-amber-950",
  REUNION_INTERNA:
    "bg-violet-50 text-violet-900 border-violet-200 hover:bg-violet-100/80 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800 dark:hover:bg-violet-950",
}

const SOURCE_DOT_STYLES: Record<CalendarSourceType, string> = {
  CULTO: "bg-indigo-600 dark:bg-indigo-400",
  EVENTO: "bg-emerald-600 dark:bg-emerald-400",
  VOLUNTARIADO: "bg-amber-600 dark:bg-amber-400",
  REUNION_INTERNA: "bg-violet-600 dark:bg-violet-400",
}

const SOURCE_BADGE_STYLES: Record<CalendarSourceType, string> = {
  CULTO:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800",
  EVENTO:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800",
  VOLUNTARIADO:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800",
  REUNION_INTERNA:
    "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/80 dark:text-violet-300 dark:border-violet-800",
}

const STATUS_BADGE_STYLES: Record<CalendarEventStatus, string> = {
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

function capitalize(str: string): string {
  if (!str) return str
  return str.charAt(0).toUpperCase() + str.slice(1)
}

function getEntryLocationLabel(entry: CalendarEntry): string {
  return entry.venue?.name || entry.external_location || "Sin espacio asignado"
}

function doesEntryOverlapDay(entry: CalendarEntry, day: Date): boolean {
  const entryStart = new Date(entry.start_at)
  const entryEnd = new Date(entry.end_at)
  if (Number.isNaN(entryStart.getTime()) || Number.isNaN(entryEnd.getTime())) {
    return false
  }
  const dayStart = startOfDay(day)
  const dayEnd = endOfDay(day)
  return entryStart <= dayEnd && entryEnd >= dayStart
}

function sortEntriesChronologically(list: CalendarEntry[]): CalendarEntry[] {
  return [...list].sort(
    (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
  )
}

function formatShortTimeRange(entry: CalendarEntry): string {
  const start = new Date(entry.start_at)
  const end = new Date(entry.end_at)
  if (Number.isNaN(start.getTime())) return ""
  if (Number.isNaN(end.getTime())) return format(start, "HH:mm", { locale: es })
  if (!isSameDay(start, end)) {
    return `${format(start, "d MMM HH:mm", { locale: es })} – ${format(end, "d MMM HH:mm", {
      locale: es,
    })}`
  }
  return `${format(start, "HH:mm", { locale: es })} – ${format(end, "HH:mm", { locale: es })}`
}

export function CalendarPage() {
  const [view, setView] = useState<CalendarViewMode>("month")
  const [currentDate, setCurrentDate] = useState<Date>(() => startOfDay(new Date()))

  const [selectedSourceType, setSelectedSourceType] = useState<string>("ALL")
  const [selectedVenueId, setSelectedVenueId] = useState<string>("ALL")
  const [selectedMinistryId, setSelectedMinistryId] = useState<string>("ALL")

  const [venues, setVenues] = useState<CalendarVenueRef[]>([])
  const [ministries, setMinistries] = useState<CalendarMinistryRef[]>([])
  const [manageableMinistryIds, setManageableMinistryIds] = useState<string[]>([])

  const canManageAll = usePermission("calendar", "manage_all")
  const canManageMinistry = usePermission("calendar", "manage_ministry")
  const canManageInternalMeetings =
    canManageAll || (canManageMinistry && manageableMinistryIds.length > 0)
  const canCreateService = usePermission("services", "read")
  const canCreateEvent = usePermission("events", "create")
  const canCreateAnything = canManageInternalMeetings || canCreateService || canCreateEvent

  const [isServiceDialogOpen, setIsServiceDialogOpen] = useState(false)
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false)
  const [recurringMeetings, setRecurringMeetings] = useState<RecurringMeeting[]>([])

  const [selectedEntry, setSelectedEntry] = useState<CalendarEntry | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<CalendarEntry | null>(null)

  useEffect(() => {
    let active = true

    const loadCatalogs = async () => {
      try {
        const meta = await calendarService.getMeta()
        if (!active) return
        setVenues(meta.venues)
        setMinistries(meta.ministries)
        setManageableMinistryIds(meta.manageable_ministry_ids)
      } catch (err) {
        console.error("Error al cargar catálogos de filtros del calendario:", err)
      }
    }

    loadCatalogs()
    return () => {
      active = false
    }
  }, [])

  const { rangeStart, rangeEnd, visibleDays, rangeTitle } = useMemo(() => {
    if (view === "month") {
      const monthStart = startOfMonth(currentDate)
      const monthEnd = endOfMonth(currentDate)
      const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
      const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
      return {
        rangeStart: startOfDay(gridStart),
        rangeEnd: endOfDay(gridEnd),
        visibleDays: eachDayOfInterval({ start: gridStart, end: gridEnd }),
        rangeTitle: capitalize(format(currentDate, "MMMM yyyy", { locale: es })),
      }
    }

    if (view === "week") {
      const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
      const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 })
      const sameMonth = isSameMonth(weekStart, weekEnd)
      const title = sameMonth
        ? `${format(weekStart, "d", { locale: es })} – ${format(
            weekEnd,
            "d 'de' MMMM yyyy",
            { locale: es }
          )}`
        : `${format(weekStart, "d MMM", { locale: es })} – ${format(
            weekEnd,
            "d MMM yyyy",
            { locale: es }
          )}`
      return {
        rangeStart: startOfDay(weekStart),
        rangeEnd: endOfDay(weekEnd),
        visibleDays: eachDayOfInterval({ start: weekStart, end: weekEnd }),
        rangeTitle: title,
      }
    }

    return {
      rangeStart: startOfDay(currentDate),
      rangeEnd: endOfDay(currentDate),
      visibleDays: [startOfDay(currentDate)],
      rangeTitle: capitalize(format(currentDate, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })),
    }
  }, [currentDate, view])

  const filters = useMemo<CalendarEntriesFilters>(() => {
    const next: CalendarEntriesFilters = {
      from: rangeStart.toISOString(),
      to: rangeEnd.toISOString(),
    }
    if (selectedSourceType !== "ALL") {
      next.source_type = selectedSourceType as CalendarSourceType
    }
    if (selectedVenueId !== "ALL") {
      next.venue_id = selectedVenueId
    }
    if (selectedMinistryId !== "ALL") {
      next.ministry_id = selectedMinistryId
    }
    return next
  }, [rangeStart, rangeEnd, selectedSourceType, selectedVenueId, selectedMinistryId])

  const { entries, loading, error, refetch, getEntryById } = useCalendarEntries(filters)

  const entriesByDay = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>()
    for (const day of visibleDays) {
      const key = format(day, "yyyy-MM-dd")
      const dayEntries = sortEntriesChronologically(
        entries.filter((entry) => doesEntryOverlapDay(entry, day))
      )
      map.set(key, dayEntries)
    }
    return map
  }, [entries, visibleDays])

  const dayEntries = useMemo(() => {
    const key = format(currentDate, "yyyy-MM-dd")
    return entriesByDay.get(key) ?? []
  }, [entriesByDay, currentDate])

  const hasActiveFilters =
    selectedSourceType !== "ALL" || selectedVenueId !== "ALL" || selectedMinistryId !== "ALL"

  const handleNavigate = (direction: "prev" | "next" | "today") => {
    if (direction === "today") {
      setCurrentDate(startOfDay(new Date()))
      return
    }

    const delta = direction === "next" ? 1 : -1
    if (view === "month") {
      setCurrentDate((prev) => (delta > 0 ? addMonths(prev, 1) : subMonths(prev, 1)))
    } else if (view === "week") {
      setCurrentDate((prev) => (delta > 0 ? addWeeks(prev, 1) : subWeeks(prev, 1)))
    } else {
      setCurrentDate((prev) => (delta > 0 ? addDays(prev, 1) : subDays(prev, 1)))
    }
  }

  const handleResetFilters = () => {
    setSelectedSourceType("ALL")
    setSelectedVenueId("ALL")
    setSelectedMinistryId("ALL")
  }

  const handleOpenEntry = (entry: CalendarEntry) => {
    setSelectedEntry(entry)
    setIsDetailOpen(true)
  }

  const handleSelectEntryById = async (entryId: string) => {
    const localMatch = entries.find((item) => item.id === entryId)
    if (localMatch) {
      setSelectedEntry(localMatch)
      setIsDetailOpen(true)
      return
    }
    try {
      const fetched = await getEntryById(entryId)
      setSelectedEntry(fetched)
      setIsDetailOpen(true)
    } catch (err) {
      console.error("Error al abrir la entrada vinculada:", err)
    }
  }

  const handleGoToDayView = (day: Date) => {
    setCurrentDate(startOfDay(day))
    setView("day")
  }

  const handleCreateInternalMeeting = () => {
    setEditingEntry(null)
    setIsFormOpen(true)
  }

  const handleOpenServiceDialog = async () => {
    try {
      const res = await meetingsService.getRecurringMeetings({ is_active: true })
      setRecurringMeetings(res.meetings)
    } catch (err) {
      console.error("Error al cargar plantillas de culto:", err)
    }
    setIsServiceDialogOpen(true)
  }

  const handleGenerateSessions = async (data: GenerateSessionsRequest) => {
    const result = await meetingsService.generateSessions(data)
    void refetch()
    return result
  }

  const handleCreateSession = async (data: CreateSessionRequest) => {
    const created = await meetingsService.createSession(data)
    void refetch()
    return created
  }

  const handleCreateEvent = async (data: CreateEventRequest) => {
    await eventsService.createEvent(data)
    toast.success("Evento creado exitosamente")
    void refetch()
  }

  const handleEditInternalMeeting = (entryToEdit: CalendarEntry) => {
    setIsDetailOpen(false)
    setEditingEntry(entryToEdit)
    setIsFormOpen(true)
  }

  const handleFormSuccess = (savedEntry: CalendarEntry) => {
    void refetch()
    if (editingEntry) {
      setSelectedEntry(savedEntry)
      setIsDetailOpen(true)
    }
    setEditingEntry(null)
  }

  const handleEntryDeleted = () => {
    setSelectedEntry(null)
    setIsDetailOpen(false)
    void refetch()
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <CalendarIcon className="h-7 w-7 text-primary" />
            Calendario Organizacional
          </h1>
          <p className="text-muted-foreground">
            Agenda unificada de cultos, eventos, jornadas de voluntariado y reuniones internas
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canCreateAnything && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Nuevo
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canCreateService && (
                  <DropdownMenuItem onSelect={() => void handleOpenServiceDialog()}>
                    <Church className="h-4 w-4 mr-2" />
                    Culto
                  </DropdownMenuItem>
                )}
                {canCreateEvent && (
                  <DropdownMenuItem onSelect={() => setIsEventDialogOpen(true)}>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Evento
                  </DropdownMenuItem>
                )}
                {canManageInternalMeetings && (
                  <DropdownMenuItem onSelect={handleCreateInternalMeeting}>
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    Reunión
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            title="Recargar calendario"
            disabled={loading}
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Controles de navegación, vista y filtros */}
      <Card>
        <CardHeader className="pb-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Navegación temporal */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-md border bg-background">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleNavigate("prev")}
                  className="rounded-r-none border-r px-2.5"
                  aria-label="Periodo anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline ml-1">Anterior</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleNavigate("today")}
                  className="rounded-none border-r px-3 font-medium"
                >
                  Hoy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleNavigate("next")}
                  className="rounded-l-none px-2.5"
                  aria-label="Periodo siguiente"
                >
                  <span className="hidden sm:inline mr-1">Siguiente</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <h2 className="text-lg sm:text-xl font-semibold tracking-tight ml-1">
                {rangeTitle}
              </h2>
            </div>

            {/* Selector de vista */}
            <Tabs value={view} onValueChange={(v) => setView(v as CalendarViewMode)}>
              <TabsList>
                <TabsTrigger value="month">Mes</TabsTrigger>
                <TabsTrigger value="week">Semana</TabsTrigger>
                <TabsTrigger value="day">Día</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Filtros */}
          <div className="flex flex-col md:flex-row md:items-center gap-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <Select value={selectedSourceType} onValueChange={setSelectedSourceType}>
                <SelectTrigger aria-label="Filtrar por tipo de actividad">
                  <SelectValue placeholder="Tipo de actividad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los tipos</SelectItem>
                  {(Object.keys(SOURCE_TYPE_LABELS) as CalendarSourceType[]).map((type) => (
                    <SelectItem key={type} value={type}>
                      {SOURCE_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedVenueId} onValueChange={setSelectedVenueId}>
                <SelectTrigger aria-label="Filtrar por espacio">
                  <SelectValue placeholder="Espacio" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los espacios</SelectItem>
                  {venues.map((venue) => (
                    <SelectItem key={venue.id} value={venue.id}>
                      {venue.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedMinistryId} onValueChange={setSelectedMinistryId}>
                <SelectTrigger aria-label="Filtrar por ministerio">
                  <SelectValue placeholder="Ministerio" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los ministerios</SelectItem>
                  {ministries.map((ministry) => (
                    <SelectItem key={ministry.id} value={String(ministry.id)}>
                      {ministry.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleResetFilters} className="shrink-0">
                <FilterX className="h-4 w-4 mr-1.5" />
                Limpiar filtros
              </Button>
            )}
          </div>

          {/* Leyenda de colores */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground pt-1">
            {(Object.keys(SOURCE_TYPE_LABELS) as CalendarSourceType[]).map((type) => (
              <div key={type} className="flex items-center gap-1.5">
                <span className={cn("h-2.5 w-2.5 rounded-full", SOURCE_DOT_STYLES[type])} />
                <span>{SOURCE_TYPE_LABELS[type]}</span>
              </div>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
              <p className="text-sm text-destructive font-medium">{error}</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Reintentar
              </Button>
            </div>
          ) : loading && entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <p className="text-sm">Cargando actividades del calendario...</p>
            </div>
          ) : view === "month" ? (
            /* ==================== VISTA MES ==================== */
            <div className="overflow-x-auto">
              <div className="min-w-[740px] rounded-lg border overflow-hidden">
                <div className="grid grid-cols-7 bg-muted/50 border-b">
                  {WEEKDAY_LABELS.map((label) => (
                    <div
                      key={label}
                      className="px-2 py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      {label}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 divide-x divide-y">
                  {visibleDays.map((day) => {
                    const key = format(day, "yyyy-MM-dd")
                    const dayItems = entriesByDay.get(key) ?? []
                    const inCurrentMonth = isSameMonth(day, currentDate)
                    const today = isToday(day)
                    const visibleChips = dayItems.slice(0, 3)
                    const remainingCount = dayItems.length - visibleChips.length

                    return (
                      <div
                        key={key}
                        className={cn(
                          "min-h-[126px] p-1.5 flex flex-col gap-1 transition-colors",
                          !inCurrentMonth && "bg-muted/25 text-muted-foreground",
                          today && "bg-primary/5"
                        )}
                      >
                        <div className="flex items-center justify-between px-1">
                          <button
                            type="button"
                            onClick={() => handleGoToDayView(day)}
                            title={`Ver agenda del ${format(day, "d 'de' MMMM", { locale: es })}`}
                            className={cn(
                              "h-6 min-w-6 px-1.5 rounded-full text-xs font-medium inline-flex items-center justify-center transition-colors hover:bg-accent",
                              today &&
                                "bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                            )}
                          >
                            {format(day, "d")}
                          </button>
                          {dayItems.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                              {dayItems.length}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col gap-1 flex-1">
                          {visibleChips.map((item) => {
                            const customColor =
                              item.source_type === "CULTO" && isValidHexColor(item.badge_color)
                                ? item.badge_color.trim()
                                : null
                            const startTime = format(new Date(item.start_at), "HH:mm", {
                              locale: es,
                            })

                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleOpenEntry(item)}
                                style={
                                  customColor
                                    ? {
                                        borderLeftWidth: "3px",
                                        borderLeftColor: customColor,
                                      }
                                    : undefined
                                }
                                className={cn(
                                  "w-full text-left rounded border px-1.5 py-1 text-[11px] leading-tight transition-colors truncate flex items-center gap-1.5",
                                  SOURCE_CHIP_STYLES[item.source_type]
                                )}
                                title={`${startTime} ${item.title}`}
                              >
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 rounded-full shrink-0",
                                    !customColor && SOURCE_DOT_STYLES[item.source_type]
                                  )}
                                  style={
                                    customColor ? { backgroundColor: customColor } : undefined
                                  }
                                />
                                <span className="font-semibold shrink-0 tabular-nums">
                                  {startTime}
                                </span>
                                <span className="truncate">{item.title}</span>
                              </button>
                            )
                          })}

                          {remainingCount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleGoToDayView(day)}
                              className="text-left px-1.5 py-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              +{remainingCount} más
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : view === "week" ? (
            /* ==================== VISTA SEMANA ==================== */
            <div className="overflow-x-auto">
              <div className="min-w-[820px] grid grid-cols-7 gap-2">
                {visibleDays.map((day) => {
                  const key = format(day, "yyyy-MM-dd")
                  const dayItems = entriesByDay.get(key) ?? []
                  const today = isToday(day)

                  return (
                    <div
                      key={key}
                      className={cn(
                        "rounded-lg border flex flex-col min-h-[360px] bg-card",
                        today && "border-primary/60 ring-1 ring-primary/20"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => handleGoToDayView(day)}
                        className={cn(
                          "px-2.5 py-2 border-b text-left transition-colors hover:bg-accent/50 rounded-t-lg",
                          today && "bg-primary/5"
                        )}
                      >
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                          {capitalize(format(day, "EEE", { locale: es }))}
                        </p>
                        <div className="flex items-center justify-between mt-0.5">
                          <span
                            className={cn(
                              "text-base font-bold",
                              today && "text-primary"
                            )}
                          >
                            {format(day, "d MMM", { locale: es })}
                          </span>
                          {dayItems.length > 0 && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              {dayItems.length}
                            </Badge>
                          )}
                        </div>
                      </button>

                      <div className="p-2 space-y-2 flex-1">
                        {dayItems.length === 0 ? (
                          <p className="text-xs text-muted-foreground text-center py-8">
                            Sin actividades
                          </p>
                        ) : (
                          dayItems.map((item) => {
                            const customColor =
                              item.source_type === "CULTO" && isValidHexColor(item.badge_color)
                                ? item.badge_color.trim()
                                : null

                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleOpenEntry(item)}
                                style={
                                  customColor
                                    ? {
                                        borderLeftWidth: "3px",
                                        borderLeftColor: customColor,
                                      }
                                    : undefined
                                }
                                className={cn(
                                  "w-full text-left rounded-md border p-2 space-y-1.5 transition-all hover:shadow-sm",
                                  SOURCE_CHIP_STYLES[item.source_type]
                                )}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[11px] font-semibold tabular-nums">
                                    {format(new Date(item.start_at), "HH:mm", { locale: es })} –{" "}
                                    {format(new Date(item.end_at), "HH:mm", { locale: es })}
                                  </span>
                                  {item.conflict_override_reason && (
                                    <span title="Excepción de conflicto registrada">
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                    </span>
                                  )}
                                </div>

                                <p className="text-xs font-semibold leading-snug line-clamp-2">
                                  {item.title}
                                </p>

                                <div className="flex flex-wrap gap-1">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] px-1.5 py-0",
                                      SOURCE_BADGE_STYLES[item.source_type]
                                    )}
                                  >
                                    {SOURCE_TYPE_SINGULAR_LABELS[item.source_type]}
                                  </Badge>

                                  {item.badge_label && (
                                    <Badge
                                      variant="outline"
                                      style={
                                        customColor
                                          ? {
                                              backgroundColor: customColor,
                                              borderColor: customColor,
                                              color: getContrastTextColor(customColor),
                                            }
                                          : undefined
                                      }
                                      className="text-[10px] px-1.5 py-0"
                                    >
                                      {item.badge_label}
                                    </Badge>
                                  )}
                                </div>

                                <div className="flex items-center justify-between gap-1 text-[11px] opacity-85 pt-0.5">
                                  <span className="truncate flex items-center gap-1">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{getEntryLocationLabel(item)}</span>
                                  </span>
                                </div>

                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[10px] px-1.5 py-0",
                                    STATUS_BADGE_STYLES[item.status]
                                  )}
                                >
                                  {CALENDAR_STATUS_LABELS[item.status]}
                                </Badge>
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            /* ==================== VISTA DÍA ==================== */
            <div className="space-y-3">
              {dayEntries.length === 0 ? (
                <div className="rounded-lg border border-dashed py-14 px-4 text-center space-y-2">
                  <CalendarIcon className="h-10 w-10 text-muted-foreground/50 mx-auto" />
                  <CardTitle className="text-base font-medium">
                    No hay actividades programadas para este día
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {hasActiveFilters
                      ? "Prueba limpiando o ajustando los filtros activos."
                      : "Selecciona otra fecha o cambia a la vista de semana o mes."}
                  </p>
                </div>
              ) : (
                dayEntries.map((item) => {
                  const customColor =
                    item.source_type === "CULTO" && isValidHexColor(item.badge_color)
                      ? item.badge_color.trim()
                      : null

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenEntry(item)}
                      style={
                        customColor
                          ? {
                              borderLeftWidth: "4px",
                              borderLeftColor: customColor,
                            }
                          : undefined
                      }
                      className={cn(
                        "w-full text-left rounded-lg border p-4 transition-all hover:shadow-md flex flex-col md:flex-row md:items-center gap-4",
                        SOURCE_CHIP_STYLES[item.source_type]
                      )}
                    >
                      {/* Bloque horario */}
                      <div className="md:w-40 shrink-0 space-y-1">
                        <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
                          <Clock className="h-4 w-4 shrink-0" />
                          <span>{formatShortTimeRange(item)}</span>
                        </div>
                        <p className="text-xs opacity-80">
                          {item.visibility === "PUBLICA" ? (
                            <span className="inline-flex items-center gap-1">
                              <Globe className="h-3 w-3" />
                              {VISIBILITY_LABELS[item.visibility]}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3" />
                              {VISIBILITY_LABELS[item.visibility]}
                            </span>
                          )}
                        </p>
                      </div>

                      {/* Contenido principal */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn("font-medium", SOURCE_BADGE_STYLES[item.source_type])}
                          >
                            {SOURCE_TYPE_SINGULAR_LABELS[item.source_type]}
                          </Badge>

                          {item.badge_label && (
                            <Badge
                              variant="outline"
                              style={
                                customColor
                                  ? {
                                      backgroundColor: customColor,
                                      borderColor: customColor,
                                      color: getContrastTextColor(customColor),
                                    }
                                  : undefined
                              }
                              className={cn(
                                "font-medium",
                                !customColor &&
                                  "bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500"
                              )}
                            >
                              <Sparkles className="h-3 w-3" />
                              {item.badge_label}
                            </Badge>
                          )}

                          <Badge
                            variant="outline"
                            className={cn("font-medium", STATUS_BADGE_STYLES[item.status])}
                          >
                            {CALENDAR_STATUS_LABELS[item.status]}
                          </Badge>

                          <Badge variant="outline" className="bg-background/80 text-foreground">
                            <ShieldAlert className="h-3 w-3" />
                            {BLOCKING_LEVEL_LABELS[item.blocking_level]}
                          </Badge>

                          {item.conflict_override_reason && (
                            <Badge
                              variant="outline"
                              className="bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              Con excepción de conflicto
                            </Badge>
                          )}
                        </div>

                        <div>
                          <h3 className="text-base font-semibold text-foreground leading-snug">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="text-xs sm:text-sm opacity-85 line-clamp-2 mt-0.5">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs opacity-90">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            {getEntryLocationLabel(item)}
                          </span>

                          {item.ministry && (
                            <span className="inline-flex items-center gap-1">
                              <Church className="h-3.5 w-3.5 shrink-0" />
                              {item.ministry.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal de detalle */}
      <CalendarEntryDetailDialog
        open={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        entry={selectedEntry}
        manageableMinistryIds={manageableMinistryIds}
        onSelectEntry={handleSelectEntryById}
        onEditEntry={handleEditInternalMeeting}
        onDeleted={handleEntryDeleted}
        onEntryUpdated={() => {
          void refetch()
        }}
      />

      {/* Modal crear / editar reunión interna */}
      <InternalMeetingFormDialog
        open={isFormOpen}
        onOpenChange={(nextOpen) => {
          setIsFormOpen(nextOpen)
          if (!nextOpen) {
            setEditingEntry(null)
          }
        }}
        entry={editingEntry}
        onSuccess={handleFormSuccess}
      />

      {/* Agendar sesión de una plantilla de culto */}
      <ApartarFechasDialog
        open={isServiceDialogOpen}
        onOpenChange={setIsServiceDialogOpen}
        meetings={recurringMeetings}
        onGenerateSessions={handleGenerateSessions}
        onCreateSession={handleCreateSession}
      />

      {/* Crear evento */}
      <CreateEventDialog
        open={isEventDialogOpen}
        onOpenChange={setIsEventDialogOpen}
        onSubmit={handleCreateEvent}
      />
    </div>
  )
}
