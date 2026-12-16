import { useEffect, useMemo, useState, type FormEvent } from "react"
import {
  Bell,
  Clock,
  Info,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  ConflictResolutionDialog,
  type ConflictItem,
} from "@/shared/components/conflict-resolution-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Separator } from "@/shared/components/ui/separator"
import { Textarea } from "@/shared/components/ui/textarea"
import { usePermission } from "@/shared/hooks/use-permission"
import {
  computeEndDateFromDuration,
  durationFromRange,
  formatCalculatedEndLabel,
  getDurationMinutes,
  type DurationUnit,
} from "@/shared/utils/duration.utils"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { calendarService } from "../services/calendar.service"
import {
  AUDIENCE_TARGET_TYPE_LABELS,
  BLOCKING_LEVEL_DESCRIPTIONS,
  BLOCKING_LEVEL_LABELS,
  CALENDAR_STATUS_LABELS,
  MEMBER_STATUS_LABELS,
  REMINDER_STATUS_LABELS,
  VISIBILITY_LABELS,
  type CalendarAttendanceMemberRef,
  type CalendarAudienceTargetType,
  type CalendarBlockingLevel,
  type CalendarEntry,
  type CalendarEventStatus,
  type CalendarMetaMinistryRole,
  type CalendarMetaSystemRole,
  type CalendarMinistryRef,
  type CalendarReminderItem,
  type CalendarVenueRef,
  type CalendarVisibility,
  type CreateInternalMeetingRequest,
  type ReminderConfigInput,
} from "../types"

const EXTERNAL_VENUE_VALUE = "__EXTERNAL__"
const NO_MINISTRY_VALUE = "__NONE__"

const BLOCKING_LEVEL_OPTIONS: CalendarBlockingLevel[] = [
  "EXCLUSIVO",
  "ESPACIO_COMPLETO",
  "COMPARTIDO",
  "INFORMATIVO",
]

const STATUS_OPTIONS: CalendarEventStatus[] = [
  "ACTIVO",
  "PLANIFICADO",
  "EN_CURSO",
  "FINALIZADO",
  "CANCELADO",
]

// Al crear solo tiene sentido iniciar como borrador o publicado
const CREATE_STATUS_OPTIONS: CalendarEventStatus[] = ["PLANIFICADO", "ACTIVO"]

const VISIBILITY_OPTIONS: CalendarVisibility[] = ["RESTRINGIDA", "PUBLICA"]

const MEMBER_STATUS_OPTIONS = ["ACTIVO", "ASISTENTE", "VISITANTE", "INACTIVO"] as const

const AUDIENCE_TARGET_OPTIONS: CalendarAudienceTargetType[] = [
  "MEMBER_STATUS",
  "MINISTRY",
  "MINISTRY_ROLE",
  "SYSTEM_ROLE",
  "MEMBER",
]

const DEFAULT_MEETING_TEMPLATE_KEY = "recordatorio_reunion"

const DEFAULT_MEETING_REMINDERS: ReminderConfigInput[] = [
  { offset_minutes: 1440, notification_key: DEFAULT_MEETING_TEMPLATE_KEY },
  { offset_minutes: 120, notification_key: DEFAULT_MEETING_TEMPLATE_KEY },
]

function formatReminderOffset(minutes: number): string {
  if (minutes === 0) return "Al inicio"
  if (minutes < 60) return `${minutes} min antes`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) return `${hours} ${hours === 1 ? "hora" : "horas"} antes`
  return `${hours} h ${mins} min antes`
}

interface DraftAudienceRule {
  target_type: CalendarAudienceTargetType
  target_value: string
  customLabel?: string
}

export interface InternalMeetingFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry?: CalendarEntry | null
  defaultMinistryId?: string | null
  onSuccess?: (savedEntry: CalendarEntry) => void
}

function isoToDateTimeLocal(isoString?: string | null): string {
  if (!isoString) return ""
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ""

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function dateTimeLocalToIso(localValue: string): string {
  const date = new Date(localValue)
  if (Number.isNaN(date.getTime())) return localValue
  return date.toISOString()
}

function formatMemberLabel(
  member: Pick<CalendarAttendanceMemberRef, "name" | "last_name" | "dni_user">
): string {
  const fullName = `${member.name ?? ""} ${member.last_name ?? ""}`.trim()
  return member.dni_user ? `${fullName} (${member.dni_user})` : fullName
}

export function InternalMeetingFormDialog({
  open,
  onOpenChange,
  entry,
  defaultMinistryId,
  onSuccess,
}: InternalMeetingFormDialogProps) {
  const isEditing = Boolean(entry)
  const canManageAll = usePermission("calendar", "manage_all")
  const canManageMinistry = usePermission("calendar", "manage_ministry")
  const isMinistryRequired = !canManageAll && canManageMinistry

  // Catálogos
  const [venues, setVenues] = useState<CalendarVenueRef[]>([])
  const [ministries, setMinistries] = useState<CalendarMinistryRef[]>([])
  const [manageableMinistryIds, setManageableMinistryIds] = useState<string[]>([])
  const [ministryRoles, setMinistryRoles] = useState<CalendarMetaMinistryRole[]>([])
  const [systemRoles, setSystemRoles] = useState<CalendarMetaSystemRole[]>([])
  const [loadingCatalogs, setLoadingCatalogs] = useState(false)

  // Campos del formulario
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [startAt, setStartAt] = useState("")
  const [durationValue, setDurationValue] = useState("1")
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("hours")
  const [venueSelection, setVenueSelection] = useState<string>(EXTERNAL_VENUE_VALUE)
  const [externalLocation, setExternalLocation] = useState("")
  const [blockingLevel, setBlockingLevel] =
    useState<CalendarBlockingLevel>("INFORMATIVO")
  const [expectedAttendees, setExpectedAttendees] = useState("")
  const [ministryId, setMinistryId] = useState<string>(NO_MINISTRY_VALUE)
  const [visibility, setVisibility] = useState<CalendarVisibility>("RESTRINGIDA")
  const [status, setStatus] = useState<CalendarEventStatus>("ACTIVO")

  // Reglas de audiencia
  const [audienceRules, setAudienceRules] = useState<DraftAudienceRule[]>([])
  const [ruleTargetType, setRuleTargetType] =
    useState<CalendarAudienceTargetType>("MEMBER_STATUS")
  const [ruleTargetValue, setRuleTargetValue] = useState<string>("")
  const [memberSearchQuery, setMemberSearchQuery] = useState("")
  const [memberSearchResults, setMemberSearchResults] = useState<CalendarAttendanceMemberRef[]>([])
  const [searchingMembers, setSearchingMembers] = useState(false)
  const [memberLabelCache, setMemberLabelCache] = useState<Record<string, string>>({})

  // Recordatorios automáticos (WhatsApp) — lista única unificada
  const [reminders, setReminders] = useState<ReminderConfigInput[]>(DEFAULT_MEETING_REMINDERS)
  const [readOnlyReminders, setReadOnlyReminders] = useState<CalendarReminderItem[]>([])
  const [reminderFormOpen, setReminderFormOpen] = useState(false)
  const [editingReminderIndex, setEditingReminderIndex] = useState<number | null>(null)
  const [reminderOffsetValue, setReminderOffsetValue] = useState("24")
  const [reminderOffsetUnit, setReminderOffsetUnit] = useState<"hours" | "minutes">("hours")
  const [reminderTemplateKey, setReminderTemplateKey] = useState(DEFAULT_MEETING_TEMPLATE_KEY)

  // Validación y envío
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  // Manejo de conflictos HTTP 409
  const [pendingPayload, setPendingPayload] =
    useState<CreateInternalMeetingRequest | null>(null)
  const [conflictState, setConflictState] = useState<{
    conflicts: ConflictItem[]
    warnings: unknown[]
    canOverride: boolean
  } | null>(null)
  const [conflictSubmitting, setConflictSubmitting] = useState(false)

  // Cargar catálogos desde /calendar/meta al abrir el diálogo (sin requerir permisos de otros módulos)
  useEffect(() => {
    if (!open) return

    let active = true
    const loadCatalogs = async () => {
      try {
        setLoadingCatalogs(true)
        const meta = await calendarService.getMeta()
        if (!active) return
        setVenues(meta.venues)
        setMinistries(meta.ministries)
        setManageableMinistryIds(meta.manageable_ministry_ids)
        setMinistryRoles(meta.ministry_roles)
        setSystemRoles(meta.system_roles)

        if (!entry && isMinistryRequired && meta.manageable_ministry_ids.length === 1) {
          setMinistryId(meta.manageable_ministry_ids[0])
        }
      } catch (err) {
        console.error("Error al cargar catálogos para reunión interna:", err)
      } finally {
        if (active) setLoadingCatalogs(false)
      }
    }

    void loadCatalogs()
    return () => {
      active = false
    }
  }, [open, entry, isMinistryRequired])

  // Inicializar valores del formulario cuando cambia `open` o `entry`
  useEffect(() => {
    if (!open) {
      setConflictState(null)
      setPendingPayload(null)
      return
    }

    setErrors({})
    setConflictState(null)
    setPendingPayload(null)
    setRuleTargetType("MEMBER_STATUS")
    setRuleTargetValue("")
    setMemberSearchQuery("")
    setMemberSearchResults([])

    if (entry) {
      setTitle(entry.title || "")
      setDescription(entry.description || "")
      setStartAt(isoToDateTimeLocal(entry.start_at))
      const initialDuration = durationFromRange(entry.start_at, entry.end_at, 1)
      setDurationValue(initialDuration.value)
      setDurationUnit(initialDuration.unit)
      setVenueSelection(entry.venue_id ? String(entry.venue_id) : EXTERNAL_VENUE_VALUE)
      setExternalLocation(entry.external_location || "")
      setBlockingLevel(entry.blocking_level || "ESPACIO_COMPLETO")
      setExpectedAttendees(
        entry.expected_attendees !== null && entry.expected_attendees !== undefined
          ? String(entry.expected_attendees)
          : ""
      )
      setMinistryId(entry.ministry_id ? String(entry.ministry_id) : NO_MINISTRY_VALUE)
      setVisibility(entry.visibility || "RESTRINGIDA")
      setStatus(entry.status || "ACTIVO")
      setAudienceRules(
        Array.isArray(entry.audience_rules)
          ? entry.audience_rules.map((r) => ({
              target_type: r.target_type,
              target_value: String(r.target_value),
              customLabel: r.label ?? undefined,
            }))
          : []
      )

      const applyReminders = (list: CalendarReminderItem[]) => {
        const locked = list.filter(
          (r) => r.status === "ENVIADO" || r.status === "PROCESANDO"
        )
        const pending = list
          .filter((r) => r.status === "PENDIENTE")
          .map((r) => ({
            offset_minutes: r.offset_minutes,
            notification_key: r.notification_key,
          }))
          .sort((a, b) => b.offset_minutes - a.offset_minutes)

        setReadOnlyReminders(locked)
        setReminders(pending)
      }

      if (Array.isArray(entry.reminders)) {
        applyReminders(entry.reminders)
      } else {
        setReadOnlyReminders([])
        setReminders([])
        void calendarService
          .getEntryReminders(entry.id)
          .then(applyReminders)
          .catch(() => undefined)
      }
    } else {
      setTitle("")
      setDescription("")
      setStartAt("")
      setDurationValue("1")
      setDurationUnit("hours")
      setVenueSelection(EXTERNAL_VENUE_VALUE)
      setExternalLocation("")
      setBlockingLevel("INFORMATIVO")
      setExpectedAttendees("")
      setMinistryId(defaultMinistryId ? String(defaultMinistryId) : NO_MINISTRY_VALUE)
      setVisibility("RESTRINGIDA")
      setStatus("ACTIVO")
      setAudienceRules([])
      setReadOnlyReminders([])
      setReminders([...DEFAULT_MEETING_REMINDERS])
    }
    setReminderFormOpen(false)
    setEditingReminderIndex(null)
    setReminderOffsetValue("24")
    setReminderOffsetUnit("hours")
    setReminderTemplateKey(DEFAULT_MEETING_TEMPLATE_KEY)
  }, [open, entry])

  // Resolver nombres legibles para reglas MEMBER existentes al editar
  useEffect(() => {
    if (!open || audienceRules.length === 0) return

    const missingMemberIds = audienceRules
      .filter(
        (r) =>
          r.target_type === "MEMBER" &&
          !r.customLabel &&
          !memberLabelCache[r.target_value]
      )
      .map((r) => r.target_value)

    if (missingMemberIds.length === 0) return

    let active = true
    const resolveMembers = async () => {
      try {
        const list = await calendarService.lookupMembers({ ids: missingMemberIds })
        if (!active) return
        const nextEntries: Record<string, string> = {}
        list.forEach((m) => {
          nextEntries[String(m.id)] = formatMemberLabel(m)
        })
        if (Object.keys(nextEntries).length > 0) {
          setMemberLabelCache((prev) => ({ ...prev, ...nextEntries }))
        }
      } catch (err) {
        console.error("Error al resolver nombres de miembros:", err)
      }
    }

    void resolveMembers()
    return () => {
      active = false
    }
  }, [open, audienceRules, memberLabelCache])

  // Búsqueda con debounce para regla de tipo MEMBER
  useEffect(() => {
    if (!open || ruleTargetType !== "MEMBER") return
    const q = memberSearchQuery.trim()
    if (q.length < 2) {
      setMemberSearchResults([])
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      try {
        setSearchingMembers(true)
        const list = await calendarService.lookupMembers({ search: q })
        if (!active) return
        setMemberSearchResults(list)
      } catch (err) {
        console.error("Error al buscar miembros:", err)
        if (active) setMemberSearchResults([])
      } finally {
        if (active) setSearchingMembers(false)
      }
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, ruleTargetType, memberSearchQuery])

  // Incluir venue actual si no está entre los activos (caso edición)
  const venueOptions = useMemo(() => {
    if (entry?.venue && !venues.some((v) => String(v.id) === String(entry.venue?.id))) {
      return [
        {
          id: String(entry.venue.id),
          name: entry.venue.name,
          capacity: entry.venue.capacity ?? null,
          is_virtual: entry.venue.is_virtual ?? false,
          is_active: false,
          description: entry.venue.description ?? null,
        } as CalendarVenueRef,
        ...venues,
      ]
    }
    return venues
  }, [venues, entry])

  const organizerMinistryOptions = useMemo(() => {
    if (!isMinistryRequired) return ministries
    return ministries.filter((m) => manageableMinistryIds.includes(String(m.id)))
  }, [isMinistryRequired, ministries, manageableMinistryIds])

  const { meetingContextVariables, meetingPreviewData } = useMemo(() => {
    const meetingTitle = title.trim() || "Reunión de Planeación"
    const parsedStart = startAt ? new Date(startAt) : null
    const dateStr =
      parsedStart && !Number.isNaN(parsedStart.getTime())
        ? new Intl.DateTimeFormat("es-CO", {
            weekday: "long",
            day: "numeric",
            month: "long",
          }).format(parsedStart)
        : "sábado 20 de diciembre"
    const timeStr =
      parsedStart && !Number.isNaN(parsedStart.getTime())
        ? new Intl.DateTimeFormat("es-CO", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          }).format(parsedStart)
        : "5:00 p. m."
    const dateTimeStr = `${dateStr} a las ${timeStr}`
    const selectedVenueName =
      venueSelection !== EXTERNAL_VENUE_VALUE
        ? venueOptions.find((v) => String(v.id) === venueSelection)?.name
        : undefined
    const locationStr = selectedVenueName || externalLocation.trim() || "Salón 2"
    const selectedMinistryName =
      ministryId !== NO_MINISTRY_VALUE
        ? ministries.find((m) => String(m.id) === ministryId)?.name
        : undefined
    const ministryStr = selectedMinistryName || "General"

    const vars: TemplateContextVariable[] = [
      { name: "user_name", label: "Nombre", sample: "Juan", positionalIndex: 1 },
      { name: "title", label: "Título de la reunión", sample: meetingTitle, positionalIndex: 2 },
      { name: "date_time", label: "Fecha y hora", sample: dateTimeStr, positionalIndex: 3 },
      { name: "location", label: "Lugar / Espacio", sample: locationStr, positionalIndex: 4 },
      { name: "date", label: "Solo fecha", sample: dateStr },
      { name: "time", label: "Solo hora", sample: timeStr },
      { name: "ministry_name", label: "Ministerio", sample: ministryStr },
    ]

    const data: Record<string, string> = {
      "1": "Juan",
      "2": meetingTitle,
      "3": dateTimeStr,
      "4": locationStr,
      user_name: "Juan",
      first_name: "Juan",
      nombre: "Juan",
      title: meetingTitle,
      evento: meetingTitle,
      date_time: dateTimeStr,
      fecha_hora: dateTimeStr,
      date: dateStr,
      fecha: dateStr,
      time: timeStr,
      hora: timeStr,
      location: locationStr,
      lugar: locationStr,
      ministry_name: ministryStr,
      ministerio: ministryStr,
    }

    return { meetingContextVariables: vars, meetingPreviewData: data }
  }, [title, startAt, venueSelection, venueOptions, externalLocation, ministryId, ministries])

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const addAudienceRule = (
    targetType: CalendarAudienceTargetType,
    targetValue: string,
    customLabel?: string
  ) => {
    const trimmedValue = targetValue.trim()
    if (!trimmedValue) return

    const exists = audienceRules.some(
      (r) => r.target_type === targetType && r.target_value === trimmedValue
    )
    if (exists) {
      setRuleTargetValue("")
      return
    }

    if (targetType === "MEMBER" && customLabel) {
      setMemberLabelCache((prev) => ({ ...prev, [trimmedValue]: customLabel }))
    }

    setAudienceRules((prev) => [
      ...prev,
      { target_type: targetType, target_value: trimmedValue, customLabel },
    ])
    setRuleTargetValue("")
  }

  const removeAudienceRule = (targetType: CalendarAudienceTargetType, targetValue: string) => {
    setAudienceRules((prev) =>
      prev.filter(
        (r) => !(r.target_type === targetType && r.target_value === targetValue)
      )
    )
  }

  const getRuleReadableLabel = (rule: DraftAudienceRule): string => {
    if (rule.customLabel) return rule.customLabel
    switch (rule.target_type) {
      case "MEMBER_STATUS":
        return MEMBER_STATUS_LABELS[rule.target_value] ?? rule.target_value
      case "MINISTRY": {
        const found = ministries.find((m) => String(m.id) === rule.target_value)
        return found ? found.name : `Ministerio #${rule.target_value}`
      }
      case "MINISTRY_ROLE": {
        const found = ministryRoles.find((mr) => String(mr.id) === rule.target_value)
        if (!found) return `Rol de ministerio #${rule.target_value}`
        return found.ministry?.name
          ? `${found.name} (${found.ministry.name})`
          : found.name
      }
      case "SYSTEM_ROLE": {
        const found = systemRoles.find((sr) => String(sr.id) === rule.target_value)
        return found ? found.name : `Rol #${rule.target_value}`
      }
      case "MEMBER":
        return memberLabelCache[rule.target_value] ?? `Miembro #${rule.target_value}`
      default:
        return rule.target_value
    }
  }

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {}

    if (!title.trim()) {
      nextErrors.title = "El título de la reunión es requerido"
    } else if (title.trim().length < 3) {
      nextErrors.title = "El título debe tener al menos 3 caracteres"
    } else if (title.trim().length > 255) {
      nextErrors.title = "El título no puede exceder 255 caracteres"
    }

    if (!startAt) {
      nextErrors.startAt = "La fecha y hora de inicio es requerida"
    } else if (Number.isNaN(new Date(startAt).getTime())) {
      nextErrors.startAt = "La fecha de inicio no es válida"
    }

    const durationMins = getDurationMinutes(durationValue, durationUnit)
    if (!durationMins) {
      nextErrors.duration = "Ingresa una duración mayor a 0"
    } else if (durationMins > 60 * 24 * 14) {
      nextErrors.duration = "La duración no puede superar los 14 días"
    }

    if (expectedAttendees.trim() !== "") {
      const parsed = Number(expectedAttendees)
      if (Number.isNaN(parsed) || !Number.isInteger(parsed) || parsed < 0) {
        nextErrors.expectedAttendees = "Debe ser un número entero mayor o igual a 0"
      }
    }

    if (isMinistryRequired && ministryId === NO_MINISTRY_VALUE) {
      nextErrors.ministryId = "Debes seleccionar el ministerio organizador"
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const extractConflictState = (err: unknown) => {
    const axiosErr = err as {
      response?: {
        status?: number
        data?: {
          data?: {
            conflicts?: unknown
            warnings?: unknown
            can_override?: unknown
          }
        }
      }
    }
    const statusCode = axiosErr?.response?.status
    const conflictData = axiosErr?.response?.data?.data
    if (statusCode === 409 && Array.isArray(conflictData?.conflicts)) {
      return {
        conflicts: conflictData.conflicts as ConflictItem[],
        warnings: Array.isArray(conflictData.warnings) ? conflictData.warnings : [],
        canOverride: Boolean(conflictData.can_override),
      }
    }
    return null
  }

  const submitPayload = async (payload: CreateInternalMeetingRequest): Promise<CalendarEntry> => {
    if (isEditing && entry) {
      return calendarService.updateEntry(entry.id, payload)
    }
    return calendarService.createEntry(payload)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const isExternal = venueSelection === EXTERNAL_VENUE_VALUE

    const remindersPayload: ReminderConfigInput[] = reminders.map((item) => ({
      offset_minutes: item.offset_minutes,
      notification_key: item.notification_key,
    }))

    const computedEnd = computeEndDateFromDuration(startAt, durationValue, durationUnit)
    if (!computedEnd) return

    const selectedVenueForSubmit = isExternal
      ? null
      : venueOptions.find((v) => String(v.id) === venueSelection) ?? null
    const effectiveBlockingLevel: CalendarBlockingLevel = selectedVenueForSubmit?.is_virtual
      ? "INFORMATIVO"
      : blockingLevel

    const payload: CreateInternalMeetingRequest = {
      source_type: "REUNION_INTERNA",
      title: title.trim(),
      description: description.trim() || null,
      start_at: dateTimeLocalToIso(startAt),
      end_at: computedEnd.toISOString(),
      venue_id: isExternal ? null : venueSelection,
      external_location: isExternal ? externalLocation.trim() || null : null,
      blocking_level: effectiveBlockingLevel,
      expected_attendees:
        expectedAttendees.trim() !== "" ? Number(expectedAttendees) : null,
      ministry_id: ministryId === NO_MINISTRY_VALUE ? null : ministryId,
      visibility,
      status,
      audience_rules: audienceRules.map((r) => ({
        target_type: r.target_type,
        target_value: r.target_value,
      })),
      reminders: remindersPayload,
    }

    try {
      setSubmitting(true)
      const saved = await submitPayload(payload)
      onSuccess?.(saved)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setPendingPayload(payload)
        setConflictState(detected)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleLinkToEntry = async (linkedEntryId: string | number) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      const saved = await submitPayload({
        ...pendingPayload,
        linked_entry_id: linkedEntryId,
      })
      setConflictState(null)
      setPendingPayload(null)
      onSuccess?.(saved)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setConflictState(detected)
      }
    } finally {
      setConflictSubmitting(false)
    }
  }

  const handleOverrideConfirm = async (reason: string) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      const saved = await submitPayload({
        ...pendingPayload,
        override_conflict: true,
        conflict_override_reason: reason,
      })
      setConflictState(null)
      setPendingPayload(null)
      onSuccess?.(saved)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setConflictState(detected)
      }
    } finally {
      setConflictSubmitting(false)
    }
  }

  const resetReminderForm = () => {
    setReminderFormOpen(false)
    setEditingReminderIndex(null)
    setReminderOffsetValue("24")
    setReminderOffsetUnit("hours")
    setReminderTemplateKey(DEFAULT_MEETING_TEMPLATE_KEY)
  }

  const openCreateReminderForm = () => {
    setEditingReminderIndex(null)
    setReminderOffsetValue("24")
    setReminderOffsetUnit("hours")
    setReminderTemplateKey(DEFAULT_MEETING_TEMPLATE_KEY)
    setReminderFormOpen(true)
  }

  const openEditReminderForm = (index: number) => {
    const target = reminders[index]
    if (!target) return
    setEditingReminderIndex(index)
    if (target.offset_minutes >= 60 && target.offset_minutes % 60 === 0) {
      setReminderOffsetValue(String(target.offset_minutes / 60))
      setReminderOffsetUnit("hours")
    } else {
      setReminderOffsetValue(String(target.offset_minutes))
      setReminderOffsetUnit("minutes")
    }
    setReminderTemplateKey(target.notification_key)
    setReminderFormOpen(true)
  }

  const handleSaveReminderItem = () => {
    const rawNum = Number(reminderOffsetValue)
    if (!Number.isFinite(rawNum) || rawNum <= 0 || !Number.isInteger(rawNum)) return
    const offsetMinutes =
      reminderOffsetUnit === "hours" ? rawNum * 60 : rawNum
    const cleanKey = reminderTemplateKey.trim()
    if (!cleanKey) return

    const duplicate =
      reminders.some(
        (r, idx) =>
          idx !== editingReminderIndex &&
          r.offset_minutes === offsetMinutes &&
          r.notification_key === cleanKey
      ) ||
      readOnlyReminders.some(
        (r) => r.offset_minutes === offsetMinutes && r.notification_key === cleanKey
      )
    if (duplicate) return

    const nextItem: ReminderConfigInput = {
      offset_minutes: offsetMinutes,
      notification_key: cleanKey,
    }

    setReminders((prev) =>
      (editingReminderIndex !== null
        ? prev.map((item, idx) => (idx === editingReminderIndex ? nextItem : item))
        : [...prev, nextItem]
      ).sort((a, b) => b.offset_minutes - a.offset_minutes)
    )
    resetReminderForm()
  }

  const removeReminderAt = (index: number) => {
    setReminders((prev) => prev.filter((_, idx) => idx !== index))
    if (editingReminderIndex === index) {
      resetReminderForm()
    } else if (editingReminderIndex !== null && index < editingReminderIndex) {
      setEditingReminderIndex(editingReminderIndex - 1)
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (submitting) return
          onOpenChange(nextOpen)
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Editar Reunión Interna" : "Nueva Reunión Interna"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Actualiza el horario, espacio, estado y reglas de convocatoria de la reunión."
                : "Programa una reunión interna, define su espacio y configura la audiencia convocada."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Título y descripción */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-title">
                  Título <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="meeting-title"
                  placeholder="Ej: Reunión de Coordinación de Servidores"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    clearFieldError("title")
                  }}
                  disabled={submitting}
                />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-description">Descripción (opcional)</Label>
                <Textarea
                  id="meeting-description"
                  rows={2}
                  placeholder="Agenda, temas a tratar o indicaciones para los convocados..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            {/* Fechas y horas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-start-at">
                  Fecha y hora de inicio <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="meeting-start-at"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => {
                    setStartAt(e.target.value)
                    clearFieldError("startAt")
                  }}
                  disabled={submitting}
                />
                {errors.startAt && (
                  <p className="text-xs text-destructive">{errors.startAt}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-duration">
                  Duración <span className="text-destructive">*</span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="meeting-duration"
                    type="number"
                    min={durationUnit === "hours" ? 0.5 : 1}
                    step={durationUnit === "hours" ? "0.5" : "1"}
                    placeholder={durationUnit === "hours" ? "Ej: 1" : "Ej: 45"}
                    value={durationValue}
                    onChange={(e) => {
                      setDurationValue(e.target.value)
                      clearFieldError("duration")
                    }}
                    disabled={submitting}
                    className="w-24"
                  />
                  <Select
                    value={durationUnit}
                    onValueChange={(v) => {
                      setDurationUnit(v as DurationUnit)
                      clearFieldError("duration")
                    }}
                    disabled={submitting}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Horas</SelectItem>
                      <SelectItem value="minutes">Minutos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(() => {
                  const endLabel = formatCalculatedEndLabel(
                    computeEndDateFromDuration(startAt, durationValue, durationUnit)
                  )
                  return endLabel ? (
                    <p className="text-[11px] text-muted-foreground">{endLabel}</p>
                  ) : null
                })()}
                {errors.duration && (
                  <p className="text-xs text-destructive">{errors.duration}</p>
                )}
              </div>
            </div>

            {/* Espacio o Ubicación externa */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-venue">Espacio / Ubicación</Label>
                <Select
                  value={venueSelection}
                  onValueChange={(val) => {
                    setVenueSelection(val)
                    const chosenVenue = venueOptions.find((v) => String(v.id) === val)
                    const isNonBlockingSpace =
                      val === EXTERNAL_VENUE_VALUE || Boolean(chosenVenue?.is_virtual)
                    if (isNonBlockingSpace) {
                      setBlockingLevel("INFORMATIVO")
                    } else if (blockingLevel === "INFORMATIVO") {
                      setBlockingLevel("ESPACIO_COMPLETO")
                    }
                  }}
                  disabled={submitting || loadingCatalogs}
                >
                  <SelectTrigger id="meeting-venue">
                    <SelectValue placeholder="Selecciona un espacio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={EXTERNAL_VENUE_VALUE}>
                      Ubicación externa / Otro lugar
                    </SelectItem>
                    {venueOptions.map((venue) => (
                      <SelectItem key={String(venue.id)} value={String(venue.id)}>
                        {venue.name}
                        {venue.is_virtual ? " (Virtual)" : ""}
                        {venue.capacity ? ` (Cap. ${venue.capacity})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {venueSelection === EXTERNAL_VENUE_VALUE ? (
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-external-location">
                    Ubicación externa (opcional)
                  </Label>
                  <div className="relative">
                    <MapPin className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
                    <Input
                      id="meeting-external-location"
                      className="pl-9"
                      placeholder="Ej: Casa pastoral, Zoom o dirección..."
                      value={externalLocation}
                      onChange={(e) => setExternalLocation(e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-expected-attendees">
                    Asistentes esperados (opcional)
                  </Label>
                  <Input
                    id="meeting-expected-attendees"
                    type="number"
                    min={0}
                    placeholder="Ej: 25"
                    value={expectedAttendees}
                    onChange={(e) => {
                      setExpectedAttendees(e.target.value)
                      clearFieldError("expectedAttendees")
                    }}
                    disabled={submitting}
                  />
                  {errors.expectedAttendees && (
                    <p className="text-xs text-destructive">
                      {errors.expectedAttendees}
                    </p>
                  )}
                </div>
              )}
            </div>

            {venueSelection === EXTERNAL_VENUE_VALUE && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-expected-attendees-ext">
                    Asistentes esperados (opcional)
                  </Label>
                  <Input
                    id="meeting-expected-attendees-ext"
                    type="number"
                    min={0}
                    placeholder="Ej: 25"
                    value={expectedAttendees}
                    onChange={(e) => {
                      setExpectedAttendees(e.target.value)
                      clearFieldError("expectedAttendees")
                    }}
                    disabled={submitting}
                  />
                  {errors.expectedAttendees && (
                    <p className="text-xs text-destructive">
                      {errors.expectedAttendees}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Nivel de bloqueo y Ministerio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(() => {
                const selectedVenue =
                  venueSelection !== EXTERNAL_VENUE_VALUE
                    ? venueOptions.find((v) => String(v.id) === venueSelection) ?? null
                    : null
                const isVirtualVenue = Boolean(selectedVenue?.is_virtual)
                return (
                  <div className="space-y-1.5">
                    <Label htmlFor="meeting-blocking-level">Nivel de bloqueo</Label>
                    <Select
                      value={isVirtualVenue ? "INFORMATIVO" : blockingLevel}
                      onValueChange={(v) => setBlockingLevel(v as CalendarBlockingLevel)}
                      disabled={submitting || isVirtualVenue}
                    >
                      <SelectTrigger id="meeting-blocking-level">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {BLOCKING_LEVEL_OPTIONS.map((level) => (
                          <SelectItem key={level} value={level}>
                            {BLOCKING_LEVEL_LABELS[level]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {isVirtualVenue
                        ? "Los espacios virtuales no generan bloqueos físicos; siempre se registran como informativos."
                        : BLOCKING_LEVEL_DESCRIPTIONS[blockingLevel]}
                    </p>
                  </div>
                )
              })()}

              <div className="space-y-1.5">
                <Label htmlFor="meeting-ministry">
                  Ministerio organizador{" "}
                  {isMinistryRequired ? (
                    <span className="text-destructive">*</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">(opcional)</span>
                  )}
                </Label>
                <Select
                  value={ministryId}
                  onValueChange={(v) => {
                    setMinistryId(v)
                    clearFieldError("ministryId")
                  }}
                  disabled={submitting || loadingCatalogs}
                >
                  <SelectTrigger id="meeting-ministry">
                    <SelectValue placeholder="Selecciona un ministerio" />
                  </SelectTrigger>
                  <SelectContent>
                    {!isMinistryRequired && (
                      <SelectItem value={NO_MINISTRY_VALUE}>
                        Sin ministerio específico
                      </SelectItem>
                    )}
                    {organizerMinistryOptions.map((ministry) => (
                      <SelectItem key={String(ministry.id)} value={String(ministry.id)}>
                        {ministry.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.ministryId && (
                  <p className="text-xs text-destructive">{errors.ministryId}</p>
                )}
              </div>
            </div>

            {/* Visibilidad y Estado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-visibility">Visibilidad</Label>
                <Select
                  value={visibility}
                  onValueChange={(v) => setVisibility(v as CalendarVisibility)}
                  disabled={submitting}
                >
                  <SelectTrigger id="meeting-visibility">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_OPTIONS.map((vis) => (
                      <SelectItem key={vis} value={vis}>
                        {VISIBILITY_LABELS[vis]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="meeting-status">Estado</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as CalendarEventStatus)}
                  disabled={submitting}
                >
                  <SelectTrigger id="meeting-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(isEditing ? STATUS_OPTIONS : CREATE_STATUS_OPTIONS).map((st) => (
                      <SelectItem key={st} value={st}>
                        {CALENDAR_STATUS_LABELS[st]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            {/* Constructor de Reglas de Audiencia */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">
                    Reglas de Audiencia / Convocatoria
                  </h3>
                </div>
                {audienceRules.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {audienceRules.length}{" "}
                    {audienceRules.length === 1 ? "regla" : "reglas"}
                  </Badge>
                )}
              </div>

              <Alert className="bg-muted/40 border-border">
                <Info className="h-4 w-4 text-primary" />
                <AlertDescription className="text-xs text-muted-foreground">
                  Si dejas la audiencia vacía y eliges un ministerio, se convocará
                  automáticamente a los roles marcados con notificación por defecto de ese
                  ministerio.
                </AlertDescription>
              </Alert>

              <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-5 space-y-1">
                    <Label className="text-xs">Tipo de regla</Label>
                    <Select
                      value={ruleTargetType}
                      onValueChange={(val) => {
                        setRuleTargetType(val as CalendarAudienceTargetType)
                        setRuleTargetValue("")
                        setMemberSearchQuery("")
                        setMemberSearchResults([])
                      }}
                      disabled={submitting}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIENCE_TARGET_OPTIONS.map((type) => (
                          <SelectItem key={type} value={type}>
                            {AUDIENCE_TARGET_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {ruleTargetType !== "MEMBER" ? (
                    <>
                      <div className="sm:col-span-5 space-y-1">
                        <Label className="text-xs">Valor</Label>
                        <Select
                          value={ruleTargetValue}
                          onValueChange={setRuleTargetValue}
                          disabled={submitting}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar..." />
                          </SelectTrigger>
                          <SelectContent>
                            {ruleTargetType === "MEMBER_STATUS" &&
                              MEMBER_STATUS_OPTIONS.map((st) => (
                                <SelectItem key={st} value={st}>
                                  {MEMBER_STATUS_LABELS[st] ?? st}
                                </SelectItem>
                              ))}

                            {ruleTargetType === "MINISTRY" &&
                              ministries.map((m) => (
                                <SelectItem key={String(m.id)} value={String(m.id)}>
                                  {m.name}
                                </SelectItem>
                              ))}

                            {ruleTargetType === "MINISTRY_ROLE" &&
                              ministryRoles.map((mr) => (
                                <SelectItem key={String(mr.id)} value={String(mr.id)}>
                                  {mr.name}
                                  {mr.ministry?.name ? ` (${mr.ministry.name})` : ""}
                                </SelectItem>
                              ))}

                            {ruleTargetType === "SYSTEM_ROLE" &&
                              systemRoles.map((sr) => (
                                <SelectItem key={String(sr.id)} value={String(sr.id)}>
                                  {sr.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="sm:col-span-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="w-full"
                          disabled={submitting || !ruleTargetValue}
                          onClick={() => addAudienceRule(ruleTargetType, ruleTargetValue)}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Agregar
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-7 space-y-1">
                      <Label className="text-xs">Buscar miembro (nombre o DNI)</Label>
                      <div className="relative">
                        <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                        <Input
                          className="pl-8"
                          placeholder="Escribe al menos 2 caracteres..."
                          value={memberSearchQuery}
                          onChange={(e) => setMemberSearchQuery(e.target.value)}
                          disabled={submitting}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Resultados de búsqueda de miembros */}
                {ruleTargetType === "MEMBER" && memberSearchQuery.trim().length >= 2 && (
                  <div className="rounded-md border bg-background max-h-40 overflow-y-auto divide-y">
                    {searchingMembers ? (
                      <div className="flex items-center justify-center py-4 text-xs text-muted-foreground gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Buscando miembros...
                      </div>
                    ) : memberSearchResults.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">
                        No se encontraron miembros con ese criterio.
                      </p>
                    ) : (
                      memberSearchResults.map((member) => {
                        const mId = String(member.id)
                        const alreadyAdded = audienceRules.some(
                          (r) => r.target_type === "MEMBER" && r.target_value === mId
                        )
                        const label = formatMemberLabel(member)
                        return (
                          <div
                            key={mId}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium truncate">
                                {member.name} {member.last_name}
                              </p>
                              <p className="text-muted-foreground">
                                {member.dni_user ? `DNI: ${member.dni_user}` : "Sin DNI"} ·{" "}
                                {member.status}
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant={alreadyAdded ? "ghost" : "outline"}
                              disabled={alreadyAdded || submitting}
                              onClick={() => addAudienceRule("MEMBER", mId, label)}
                              className="h-7 text-xs shrink-0"
                            >
                              <UserPlus className="h-3.5 w-3.5 mr-1" />
                              {alreadyAdded ? "Agregado" : "Agregar"}
                            </Button>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}

                {/* Reglas agregadas */}
                {audienceRules.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {audienceRules.map((rule) => (
                      <Badge
                        key={`${rule.target_type}:${rule.target_value}`}
                        variant="secondary"
                        className="pl-2.5 pr-1 py-1 gap-1.5 text-xs font-normal"
                      >
                        <span className="font-semibold">
                          {AUDIENCE_TARGET_TYPE_LABELS[rule.target_type]}:
                        </span>
                        <span>{getRuleReadableLabel(rule)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            removeAudienceRule(rule.target_type, rule.target_value)
                          }
                          disabled={submitting}
                          className="ml-0.5 rounded-full p-0.5 hover:bg-destructive/15 hover:text-destructive transition-colors"
                          aria-label="Eliminar regla"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Recordatorios automáticos (WhatsApp) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">
                    Recordatorios automáticos (WhatsApp)
                  </h3>
                  <Badge variant="secondary" className="text-xs">
                    {reminders.length + readOnlyReminders.length}
                  </Badge>
                </div>
                {!reminderFormOpen ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openCreateReminderForm}
                    disabled={submitting}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Nuevo recordatorio
                  </Button>
                ) : null}
              </div>

              {readOnlyReminders.length === 0 && reminders.length === 0 ? (
                <div className="rounded-lg border border-dashed p-3.5 text-xs text-muted-foreground">
                  No hay recordatorios programados para esta reunión. Haz clic en{" "}
                  <strong>Nuevo recordatorio</strong> para agregar uno.
                </div>
              ) : (
                <div className="space-y-2">
                  {readOnlyReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="flex items-center justify-between gap-2 text-xs bg-muted/30 rounded-lg border px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="font-medium">
                          {formatReminderOffset(rem.offset_minutes)}
                        </span>
                        <code className="font-mono text-[11px] bg-muted px-1.5 py-0.5 rounded truncate">
                          {rem.notification_key}
                        </code>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          rem.status === "ENVIADO"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[11px]"
                            : "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30 text-[11px]"
                        }
                      >
                        {REMINDER_STATUS_LABELS[rem.status]}
                      </Badge>
                    </div>
                  ))}

                  {reminders.map((rem, index) => {
                    const isEditingThis = reminderFormOpen && editingReminderIndex === index
                    return (
                      <div
                        key={`${rem.offset_minutes}:${rem.notification_key}:${index}`}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 bg-card text-xs transition-colors ${
                          isEditingThis ? "ring-2 ring-primary/40 border-primary" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="font-medium text-sm">
                            {formatReminderOffset(rem.offset_minutes)}
                          </span>
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            {rem.notification_key}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={submitting}
                            onClick={() => openEditReminderForm(index)}
                          >
                            <Pencil className="h-3 w-3 mr-1" />
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                            disabled={submitting}
                            onClick={() => removeReminderAt(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" />
                            Quitar
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {reminderFormOpen ? (
                <div className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
                  <div className="flex items-center justify-between gap-2 border-b pb-2">
                    <p className="text-xs font-semibold">
                      {editingReminderIndex !== null
                        ? "Editar recordatorio"
                        : "Nuevo recordatorio"}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={resetReminderForm}
                      disabled={submitting}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1 min-w-0">
                      <Label className="text-xs">Anticipación</Label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        value={reminderOffsetValue}
                        onChange={(e) => setReminderOffsetValue(e.target.value)}
                        disabled={submitting}
                        placeholder="24"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <Label className="text-xs">Unidad</Label>
                      <Select
                        value={reminderOffsetUnit}
                        onValueChange={(val) =>
                          setReminderOffsetUnit(val as "hours" | "minutes")
                        }
                        disabled={submitting}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hours">Horas antes</SelectItem>
                          <SelectItem value="minutes">Minutos antes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <WhatsAppTemplatePicker
                        value={reminderTemplateKey}
                        onChange={setReminderTemplateKey}
                        contextVariables={meetingContextVariables}
                        previewData={meetingPreviewData}
                        defaultNewTemplateName={
                          title.trim() ? `recordatorio_${title}` : "recordatorio_reunion"
                        }
                        label="Plantilla de WhatsApp para este recordatorio"
                        disabled={submitting}
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={submitting}
                        onClick={resetReminderForm}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          submitting ||
                          reminderOffsetValue.trim() === "" ||
                          Number(reminderOffsetValue) <= 0 ||
                          !reminderTemplateKey.trim()
                        }
                        onClick={handleSaveReminderItem}
                      >
                        {editingReminderIndex !== null
                          ? "Actualizar recordatorio"
                          : "Agregar a la reunión"}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? "Guardar Cambios" : "Crear Reunión Interna"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConflictResolutionDialog
        open={Boolean(conflictState)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setConflictState(null)
          }
        }}
        conflicts={conflictState?.conflicts ?? []}
        warnings={conflictState?.warnings ?? []}
        canOverride={conflictState?.canOverride ?? false}
        submitting={conflictSubmitting}
        onLinkToEntry={handleLinkToEntry}
        onOverrideConfirm={handleOverrideConfirm}
      />
    </>
  )
}
