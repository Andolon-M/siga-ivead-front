import { useState, useEffect, useMemo, useCallback } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Edit2,
  FlaskConical,
  History,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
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
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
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
import { Switch } from "@/shared/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Textarea } from "@/shared/components/ui/textarea"
import { settingsService } from "../services/settings.service"
import type {
  AvailableMetaTemplate,
  NotificationTemplateMapping,
  NotificationTemplateVariableMapping,
  ReminderLogItem,
  ReminderLogStatus,
  ReminderLogsPagination,
  ReminderLogsSummary,
} from "../types"

interface NotificationTemplatesTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

type TemplateStatusFilter = "all" | "active" | "inactive"
type LogStatusFilter = "ALL" | ReminderLogStatus

const OFFSET_PRESETS: ReadonlyArray<{ label: string; minutes: number }> = [
  { label: "2h (120m)", minutes: 120 },
  { label: "24h (1440m)", minutes: 1440 },
  { label: "38h (2280m)", minutes: 2280 },
  { label: "48h (2880m)", minutes: 2880 },
]

const SUPPORTED_TOKENS: ReadonlyArray<{ token: string; label: string }> = [
  { token: "first_name", label: "Nombre" },
  { token: "full_name", label: "Nombre completo" },
  { token: "title", label: "Título" },
  { token: "date", label: "Fecha" },
  { token: "time", label: "Hora" },
  { token: "date_time", label: "Fecha y hora" },
  { token: "location", label: "Lugar / Espacio" },
  { token: "ministry_name", label: "Ministerio" },
]

const DEFAULT_VARIABLE_MAPPING_JSON = JSON.stringify(
  { body: ["first_name", "title", "date_time", "location"] },
  null,
  2
)

interface TemplateFormState {
  notification_key: string
  display_name: string
  description: string
  meta_template_name: string
  language: string
  default_offset_minutes: string
  variable_mapping_json: string
  is_active: boolean
  is_test_mode: boolean
  test_recipients_text: string
}

const INITIAL_FORM_STATE: TemplateFormState = {
  notification_key: "",
  display_name: "",
  description: "",
  meta_template_name: "",
  language: "es_CO",
  default_offset_minutes: "1440",
  variable_mapping_json: DEFAULT_VARIABLE_MAPPING_JSON,
  is_active: true,
  is_test_mode: false,
  test_recipients_text: "",
}

function sanitizeNotificationKey(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^A-Z0-9_]/g, "")
}

export function formatOffsetReadable(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "Sin anticipación fija"
  if (minutes === 0) return "Al inicio (0 min)"
  if (minutes < 60) return `${minutes} min antes`

  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60

  if (mins === 0) {
    return `${hours} ${hours === 1 ? "hora" : "horas"} antes`
  }
  return `${hours} h ${mins} min antes`
}

function formatLogDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return "—"
  return format(parsed, "dd MMM yyyy, HH:mm:ss", { locale: es })
}

function parseTestRecipients(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function parseVariableMappingJson(
  rawJson: string
): { value: NotificationTemplateVariableMapping | null; error: string | null } {
  const trimmed = rawJson.trim()
  if (!trimmed) {
    return { value: null, error: null }
  }
  try {
    const parsed = JSON.parse(trimmed)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        value: null,
        error: "Debe ser un objeto JSON válido, ej: { \"body\": [\"first_name\"] }",
      }
    }
    return { value: parsed as NotificationTemplateVariableMapping, error: null }
  } catch {
    return { value: null, error: "JSON inválido. Revisa la sintaxis." }
  }
}

export function NotificationTemplatesTab({
  canManage,
  onCountChange,
}: NotificationTemplatesTabProps) {
  const [subTab, setSubTab] = useState<"templates" | "logs">("templates")

  // Sub-pestaña 1: Plantillas y Mapeos
  const [templates, setTemplates] = useState<NotificationTemplateMapping[]>([])
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(true)
  const [templatesError, setTemplatesError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<TemplateStatusFilter>("all")

  // Catálogo opcional de Meta Templates
  const [availableMetaTemplates, setAvailableMetaTemplates] = useState<AvailableMetaTemplate[]>([])

  // Ejecución manual del motor
  const [isRunningEngine, setIsRunningEngine] = useState(false)

  // Modal Crear / Editar plantilla
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplateMapping | null>(null)
  const [formState, setFormState] = useState<TemplateFormState>(INITIAL_FORM_STATE)
  const [isSaving, setIsSaving] = useState(false)

  // Confirmación eliminar
  const [templateToDelete, setTemplateToDelete] = useState<NotificationTemplateMapping | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Sub-pestaña 2: Historial de Envíos
  const [logs, setLogs] = useState<ReminderLogItem[]>([])
  const [logsPagination, setLogsPagination] = useState<ReminderLogsPagination>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  })
  const [logsSummary, setLogsSummary] = useState<ReminderLogsSummary>({
    total: 0,
    sent: 0,
    failed: 0,
  })
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)
  const [logsError, setLogsError] = useState<string | null>(null)
  const [logsLoadedOnce, setLogsLoadedOnce] = useState(false)
  const [logStatusFilter, setLogStatusFilter] = useState<LogStatusFilter>("ALL")
  const [logKeyFilter, setLogKeyFilter] = useState<string>("ALL")
  const [logPage, setLogPage] = useState(1)

  const loadTemplates = useCallback(async () => {
    setIsLoadingTemplates(true)
    setTemplatesError(null)
    try {
      const data = await settingsService.getNotificationTemplates()
      setTemplates(data)
      onCountChange?.(data.length)
    } catch (err) {
      console.error("Error al cargar plantillas de notificación:", err)
      setTemplatesError("No se pudieron cargar las plantillas de notificación.")
    } finally {
      setIsLoadingTemplates(false)
    }
  }, [onCountChange])

  const loadMetaTemplatesSilently = useCallback(async () => {
    const list = await settingsService.getAvailableMetaTemplates()
    setAvailableMetaTemplates(list)
  }, [])

  const loadLogs = useCallback(
    async (targetPage = logPage) => {
      setIsLoadingLogs(true)
      setLogsError(null)
      try {
        const res = await settingsService.getReminderLogs({
          page: targetPage,
          limit: 20,
          status: logStatusFilter === "ALL" ? undefined : logStatusFilter,
          notification_key: logKeyFilter === "ALL" ? undefined : logKeyFilter,
        })
        setLogs(res.logs)
        setLogsPagination(res.pagination)
        setLogsSummary(res.summary)
        setLogsLoadedOnce(true)
      } catch (err) {
        console.error("Error al cargar historial de envíos:", err)
        setLogsError("No se pudo cargar el historial de envíos de recordatorios.")
      } finally {
        setIsLoadingLogs(false)
      }
    },
    [logPage, logStatusFilter, logKeyFilter]
  )

  useEffect(() => {
    void loadTemplates()
    void loadMetaTemplatesSilently()
  }, [loadTemplates, loadMetaTemplatesSilently])

  useEffect(() => {
    if (subTab === "logs") {
      void loadLogs(logPage)
    }
  }, [subTab, logPage, logStatusFilter, logKeyFilter, loadLogs])

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (statusFilter === "active" && !tpl.is_active) return false
      if (statusFilter === "inactive" && tpl.is_active) return false

      if (!searchTerm.trim()) return true
      const term = searchTerm.toLowerCase().trim()
      return (
        tpl.display_name.toLowerCase().includes(term) ||
        tpl.notification_key.toLowerCase().includes(term) ||
        tpl.meta_template_name.toLowerCase().includes(term) ||
        (tpl.description?.toLowerCase().includes(term) ?? false)
      )
    })
  }, [templates, searchTerm, statusFilter])

  const activeTemplatesCount = useMemo(
    () => templates.filter((t) => t.is_active).length,
    [templates]
  )
  const testModeCount = useMemo(
    () => templates.filter((t) => t.is_test_mode).length,
    [templates]
  )

  const parsedJsonPreview = useMemo(
    () => parseVariableMappingJson(formState.variable_mapping_json),
    [formState.variable_mapping_json]
  )

  const parsedTestRecipients = useMemo(
    () => parseTestRecipients(formState.test_recipients_text),
    [formState.test_recipients_text]
  )

  const availableNotificationKeys = useMemo(() => {
    const set = new Set<string>()
    templates.forEach((t) => set.add(t.notification_key))
    return Array.from(set).sort()
  }, [templates])

  const handleRunEngineNow = async () => {
    setIsRunningEngine(true)
    try {
      const result = await settingsService.triggerRemindersNow()
      toast.success("Motor de recordatorios ejecutado", {
        description: `Candidatos: ${result.candidates} · Recordatorios enviados: ${result.sentReminders} (${result.messagesSent} mensajes) · Fallidos: ${result.failedReminders}`,
        duration: 5000,
      })
      if (subTab === "logs" || logsLoadedOnce) {
        await loadLogs(logPage)
      }
    } catch (err) {
      console.error("Error al ejecutar motor de recordatorios:", err)
    } finally {
      setIsRunningEngine(false)
    }
  }

  const handleOpenCreate = () => {
    setEditingTemplate(null)
    setFormState(INITIAL_FORM_STATE)
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (tpl: NotificationTemplateMapping) => {
    setEditingTemplate(tpl)
    setFormState({
      notification_key: tpl.notification_key,
      display_name: tpl.display_name,
      description: tpl.description ?? "",
      meta_template_name: tpl.meta_template_name,
      language: tpl.language || "es_CO",
      default_offset_minutes:
        tpl.default_offset_minutes !== null && tpl.default_offset_minutes !== undefined
          ? String(tpl.default_offset_minutes)
          : "",
      variable_mapping_json: tpl.variable_mapping
        ? JSON.stringify(tpl.variable_mapping, null, 2)
        : "",
      is_active: tpl.is_active,
      is_test_mode: tpl.is_test_mode,
      test_recipients_text: Array.isArray(tpl.test_recipients)
        ? tpl.test_recipients.join(", ")
        : "",
    })
    setIsDialogOpen(true)
  }

  const handleAppendTokenToMapping = (token: string) => {
    const current = parseVariableMappingJson(formState.variable_mapping_json)
    const base: NotificationTemplateVariableMapping = current.value
      ? { ...current.value }
      : {}
    const currentBody = Array.isArray(base.body)
      ? base.body.map(String)
      : []
    const nextMapping: NotificationTemplateVariableMapping = {
      ...base,
      body: [...currentBody, token],
    }
    setFormState((prev) => ({
      ...prev,
      variable_mapping_json: JSON.stringify(nextMapping, null, 2),
    }))
  }

  const handleApplyMappingPreset = (bodyTokens: string[] | null) => {
    setFormState((prev) => ({
      ...prev,
      variable_mapping_json: bodyTokens
        ? JSON.stringify({ body: bodyTokens }, null, 2)
        : "",
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const cleanKey = sanitizeNotificationKey(formState.notification_key)
    const trimmedName = formState.display_name.trim()
    const trimmedMetaName = formState.meta_template_name.trim()
    const trimmedLang = formState.language.trim() || "es_CO"

    if (!editingTemplate && !cleanKey) {
      toast.error("La clave de notificación es requerida")
      return
    }
    if (!trimmedName) {
      toast.error("El nombre visible es requerido")
      return
    }
    if (!trimmedMetaName) {
      toast.error("El nombre de la plantilla en Meta es requerido")
      return
    }

    let parsedOffset: number | null = null
    if (formState.default_offset_minutes.trim() !== "") {
      const num = Number(formState.default_offset_minutes.trim())
      if (!Number.isInteger(num) || num < 1) {
        toast.error("La anticipación debe ser un número entero mayor o igual a 1 minuto")
        return
      }
      parsedOffset = num
    }

    if (parsedJsonPreview.error) {
      toast.error(parsedJsonPreview.error)
      return
    }

    const recipients = parseTestRecipients(formState.test_recipients_text)
    if (formState.is_test_mode && recipients.length === 0) {
      toast.error("En modo prueba debes ingresar al menos un número de teléfono")
      return
    }

    setIsSaving(true)
    try {
      if (editingTemplate) {
        await settingsService.updateNotificationTemplate(editingTemplate.id, {
          display_name: trimmedName,
          description: formState.description.trim() || null,
          meta_template_name: trimmedMetaName,
          language: trimmedLang,
          default_offset_minutes: parsedOffset,
          variable_mapping: parsedJsonPreview.value,
          is_active: formState.is_active,
          is_test_mode: formState.is_test_mode,
          test_recipients: formState.is_test_mode ? recipients : [],
        })
      } else {
        await settingsService.createNotificationTemplate({
          notification_key: cleanKey,
          display_name: trimmedName,
          description: formState.description.trim() || null,
          meta_template_name: trimmedMetaName,
          language: trimmedLang,
          default_offset_minutes: parsedOffset,
          variable_mapping: parsedJsonPreview.value,
          is_active: formState.is_active,
          is_test_mode: formState.is_test_mode,
          test_recipients: formState.is_test_mode ? recipients : [],
        })
      }

      setIsDialogOpen(false)
      await loadTemplates()
    } catch (err) {
      console.error("Error al guardar plantilla de notificación:", err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!templateToDelete) return
    setIsDeleting(true)
    try {
      await settingsService.deleteNotificationTemplate(templateToDelete.id)
      setTemplateToDelete(null)
      await loadTemplates()
    } catch (err) {
      console.error("Error al eliminar plantilla de notificación:", err)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Tabs
        value={subTab}
        onValueChange={(v) => setSubTab(v as "templates" | "logs")}
        className="space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="grid grid-cols-2 w-full sm:w-auto sm:min-w-[360px]">
            <TabsTrigger value="templates" className="gap-2 text-xs sm:text-sm">
              <Bell className="h-4 w-4 shrink-0" />
              <span>Plantillas y Mapeos</span>
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                {templates.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="logs" className="gap-2 text-xs sm:text-sm">
              <History className="h-4 w-4 shrink-0" />
              <span>Historial de Envíos</span>
              {logsLoadedOnce && (
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {logsSummary.total}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {canManage && (
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                variant="outline"
                onClick={handleRunEngineNow}
                disabled={isRunningEngine}
                className="gap-2"
              >
                {isRunningEngine ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                )}
                Ejecutar motor ahora
              </Button>
              {subTab === "templates" && (
                <Button onClick={handleOpenCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Nueva Plantilla
                </Button>
              )}
            </div>
          )}
        </div>

        {/* SUB-PESTAÑA 1: PLANTILLAS Y MAPEOS */}
        <TabsContent value="templates" className="mt-0">
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-xl flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    Plantillas de Notificación y Recordatorios
                  </CardTitle>
                  <CardDescription>
                    Mapea claves internas de recordatorios con plantillas aprobadas de Meta WhatsApp y sus variables dinámicas.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={loadTemplates}
                  disabled={isLoadingTemplates}
                  title="Actualizar listado"
                  className="shrink-0 self-start sm:self-center"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isLoadingTemplates ? "animate-spin" : ""}`}
                  />
                </Button>
              </div>

              {/* Filtros y resumen */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 max-w-xl">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nombre, clave o plantilla Meta..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 h-9"
                    />
                  </div>
                  <Select
                    value={statusFilter}
                    onValueChange={(val) => setStatusFilter(val as TemplateStatusFilter)}
                  >
                    <SelectTrigger className="w-full sm:w-44 h-9">
                      <SelectValue placeholder="Estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas ({templates.length})</SelectItem>
                      <SelectItem value="active">Activas ({activeTemplatesCount})</SelectItem>
                      <SelectItem value="inactive">
                        Inactivas ({templates.length - activeTemplatesCount})
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <Badge variant="secondary" className="gap-1 font-normal">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    {activeTemplatesCount} activas
                  </Badge>
                  {testModeCount > 0 && (
                    <Badge
                      variant="outline"
                      className="gap-1 font-normal bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                    >
                      <FlaskConical className="h-3 w-3" />
                      {testModeCount} en modo prueba
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {isLoadingTemplates ? (
                <div className="flex flex-col items-center justify-center h-48 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Cargando plantillas de notificación...
                  </p>
                </div>
              ) : templatesError ? (
                <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <p className="text-sm">{templatesError}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={loadTemplates}>
                    Reintentar
                  </Button>
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="text-center py-12 border border-dashed rounded-xl space-y-3">
                  <Bell className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold">
                      No se encontraron plantillas configuradas
                    </h4>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                      {searchTerm || statusFilter !== "all"
                        ? "Intenta ajustar los filtros de búsqueda para ver otros mapeos."
                        : "Crea tu primera plantilla para vincular recordatorios del calendario con WhatsApp."}
                    </p>
                  </div>
                  {canManage && !searchTerm && statusFilter === "all" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleOpenCreate}
                      className="gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Crear primera plantilla
                    </Button>
                  )}
                </div>
              ) : (
                <div className="border rounded-xl overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Plantilla / Descripción</TableHead>
                        <TableHead>Clave interna</TableHead>
                        <TableHead>Plantilla Meta</TableHead>
                        <TableHead>Anticipación</TableHead>
                        <TableHead>Modo</TableHead>
                        <TableHead>Estado</TableHead>
                        {canManage && (
                          <TableHead className="text-right w-[100px]">Acciones</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTemplates.map((tpl) => {
                        const recipientCount = Array.isArray(tpl.test_recipients)
                          ? tpl.test_recipients.length
                          : 0
                        return (
                          <TableRow key={tpl.id} className="hover:bg-muted/40">
                            <TableCell>
                              <div className="space-y-0.5 max-w-xs">
                                <p className="font-medium leading-tight">
                                  {tpl.display_name}
                                </p>
                                {tpl.description && (
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {tpl.description}
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <code className="text-xs font-mono bg-muted px-2 py-1 rounded-md">
                                {tpl.notification_key}
                              </code>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium">
                                  {tpl.meta_template_name}
                                </span>
                                <Badge variant="outline" className="text-[11px] px-1.5 py-0">
                                  {tpl.language}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                                <Clock className="h-3.5 w-3.5 shrink-0" />
                                {formatOffsetReadable(tpl.default_offset_minutes)}
                              </span>
                            </TableCell>
                            <TableCell>
                              {tpl.is_test_mode ? (
                                <Badge
                                  variant="outline"
                                  className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40"
                                >
                                  <FlaskConical className="h-3 w-3" />
                                  Prueba ({recipientCount})
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  Producción
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {tpl.is_active ? (
                                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20">
                                  Activa
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-muted-foreground">
                                  Inactiva
                                </Badge>
                              )}
                            </TableCell>
                            {canManage && (
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                    onClick={() => handleOpenEdit(tpl)}
                                    title="Editar plantilla"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() => setTemplateToDelete(tpl)}
                                    title="Eliminar plantilla"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SUB-PESTAÑA 2: HISTORIAL DE ENVÍOS */}
        <TabsContent value="logs" className="mt-0 space-y-4">
          {/* Tarjetas resumen */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">
                    Total registrados
                  </p>
                  <p className="text-2xl font-bold mt-0.5">{logsSummary.total}</p>
                </div>
                <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <History className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Enviados (SENT)</p>
                  <p className="text-2xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
                    {logsSummary.sent}
                  </p>
                </div>
                <div className="h-9 w-9 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Fallidos (FAILED)</p>
                  <p className="text-2xl font-bold mt-0.5 text-rose-600 dark:text-rose-400">
                    {logsSummary.failed}
                  </p>
                </div>
                <div className="h-9 w-9 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <XCircle className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-xl flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" />
                    Historial de Envíos de Recordatorios
                  </CardTitle>
                  <CardDescription>
                    Auditoría de mensajes WhatsApp enviados o fallidos por el motor de recordatorios.
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadLogs(logPage)}
                  disabled={isLoadingLogs}
                  className="gap-2 shrink-0 self-start sm:self-center"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoadingLogs ? "animate-spin" : ""}`} />
                  Recargar
                </Button>
              </div>

              {/* Filtros */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3">
                <Select
                  value={logStatusFilter}
                  onValueChange={(val) => {
                    setLogStatusFilter(val as LogStatusFilter)
                    setLogPage(1)
                  }}
                >
                  <SelectTrigger className="w-full sm:w-44 h-9">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos los estados</SelectItem>
                    <SelectItem value="SENT">Enviados (SENT)</SelectItem>
                    <SelectItem value="FAILED">Fallidos (FAILED)</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={logKeyFilter}
                  onValueChange={(val) => {
                    setLogKeyFilter(val)
                    setLogPage(1)
                  }}
                >
                  <SelectTrigger className="w-full sm:w-64 h-9">
                    <SelectValue placeholder="Clave de notificación" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas las plantillas</SelectItem>
                    {availableNotificationKeys.map((key) => (
                      <SelectItem key={key} value={key}>
                        {key}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {isLoadingLogs ? (
                <div className="flex flex-col items-center justify-center h-48 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Cargando historial de envíos...
                  </p>
                </div>
              ) : logsError ? (
                <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <p className="text-sm">{logsError}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void loadLogs(logPage)}>
                    Reintentar
                  </Button>
                </div>
              ) : logs.length === 0 ? (
                <div className="text-center py-12 border border-dashed rounded-xl space-y-2">
                  <History className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
                  <h4 className="text-sm font-semibold">No hay envíos registrados</h4>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    {logStatusFilter !== "ALL" || logKeyFilter !== "ALL"
                      ? "No se encontraron registros con los filtros seleccionados."
                      : "Cuando el motor procese recordatorios del calendario, verás aquí el detalle de cada envío."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="border rounded-xl overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[175px]">Fecha / Hora</TableHead>
                          <TableHead>Actividad</TableHead>
                          <TableHead>Plantilla</TableHead>
                          <TableHead>Miembro y Teléfono</TableHead>
                          <TableHead className="w-[110px]">Estado</TableHead>
                          <TableHead>Detalle</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.map((log) => {
                          const memberName = log.member
                            ? `${log.member.name ?? ""} ${log.member.last_name ?? ""}`.trim()
                            : `Miembro #${log.member_id}`
                          const activityTitle =
                            log.reminder?.entry?.title ??
                            (log.reminder?.entry_id
                              ? `Actividad #${log.reminder.entry_id}`
                              : "—")
                          const isSent = log.status === "SENT"

                          return (
                            <TableRow key={log.id} className="hover:bg-muted/40">
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {formatLogDateTime(log.sent_at)}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5 max-w-xs">
                                  <p className="text-sm font-medium leading-tight">
                                    {activityTitle}
                                  </p>
                                  {log.reminder?.offset_minutes !== undefined && (
                                    <p className="text-xs text-muted-foreground">
                                      {formatOffsetReadable(log.reminder.offset_minutes)}
                                    </p>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                {log.reminder?.notification_key ? (
                                  <code className="text-xs font-mono bg-muted px-2 py-0.5 rounded">
                                    {log.reminder.notification_key}
                                  </code>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5">
                                  <p className="text-sm font-medium leading-tight">
                                    {memberName || `Miembro #${log.member_id}`}
                                  </p>
                                  <p className="text-xs text-muted-foreground font-mono">
                                    {log.phone}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                {isSent ? (
                                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20">
                                    SENT
                                  </Badge>
                                ) : (
                                  <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/20">
                                    FAILED
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="max-w-xs">
                                {isSent ? (
                                  <span className="text-xs font-mono text-muted-foreground break-all">
                                    {log.provider_message_id || "Enviado sin ID"}
                                  </span>
                                ) : (
                                  <span className="text-xs text-rose-600 dark:text-rose-400 break-words">
                                    {log.error_message || "Error al enviar mensaje"}
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Paginación */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
                    <p>
                      Mostrando página {logsPagination.page} de{" "}
                      {Math.max(1, logsPagination.totalPages)} ({logsPagination.total}{" "}
                      {logsPagination.total === 1 ? "registro" : "registros"})
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={logPage <= 1 || isLoadingLogs}
                        onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                        className="h-8 gap-1"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Anterior
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={logPage >= logsPagination.totalPages || isLoadingLogs}
                        onClick={() => setLogPage((p) => p + 1)}
                        className="h-8 gap-1"
                      >
                        Siguiente
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* DIÁLOGO CREAR / EDITAR PLANTILLA */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editingTemplate
                  ? "Editar Plantilla de Notificación"
                  : "Nueva Plantilla de Notificación"}
              </DialogTitle>
              <DialogDescription>
                {editingTemplate
                  ? "Actualiza la plantilla de Meta, el mapeo de variables o el modo de prueba."
                  : "Configura una clave interna y conéctala con una plantilla aprobada de WhatsApp."}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-key">
                    Clave interna (notification_key) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="tpl-key"
                    placeholder="Ej: CALENDAR_REMINDER_24H"
                    value={formState.notification_key}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        notification_key: sanitizeNotificationKey(e.target.value),
                      }))
                    }
                    disabled={Boolean(editingTemplate)}
                    className="font-mono text-sm"
                    maxLength={100}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {editingTemplate
                      ? "La clave no puede modificarse después de crearse."
                      : "Se formatea automáticamente en MAYÚSCULAS_CON_GUIONES_BAJOS."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tpl-display-name">
                    Nombre visible <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="tpl-display-name"
                    placeholder="Ej: Recordatorio Reunión 24h"
                    value={formState.display_name}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, display_name: e.target.value }))
                    }
                    maxLength={150}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tpl-description">Descripción (opcional)</Label>
                <Textarea
                  id="tpl-description"
                  rows={2}
                  placeholder="Cuándo y para qué tipo de actividad se utiliza esta plantilla..."
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
              </div>

              {/* Plantilla Meta + Idioma */}
              <div className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Plantilla en Meta WhatsApp
                  </Label>
                  {availableMetaTemplates.length > 0 && (
                    <Badge variant="secondary" className="text-[11px]">
                      {availableMetaTemplates.length} aprobadas disponibles
                    </Badge>
                  )}
                </div>

                {availableMetaTemplates.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Seleccionar de plantillas aprobadas (opcional)
                    </Label>
                    <Select
                      value={
                        availableMetaTemplates.some(
                          (m) => m.name === formState.meta_template_name
                        )
                          ? formState.meta_template_name
                          : ""
                      }
                      onValueChange={(name) => {
                        const matched = availableMetaTemplates.find((m) => m.name === name)
                        setFormState((prev) => ({
                          ...prev,
                          meta_template_name: name,
                          language: matched?.language || prev.language,
                        }))
                      }}
                    >
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Elige una plantilla aprobada de Meta..." />
                      </SelectTrigger>
                      <SelectContent>
                        {availableMetaTemplates.map((m) => (
                          <SelectItem key={`${m.id}-${m.language}`} value={m.name}>
                            {m.name} ({m.language})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label htmlFor="tpl-meta-name">
                      Nombre exacto de plantilla Meta <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="tpl-meta-name"
                      placeholder="Ej: recordatorio_reunion_ivead"
                      value={formState.meta_template_name}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          meta_template_name: e.target.value,
                        }))
                      }
                      className="bg-background font-mono text-sm"
                      maxLength={150}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-language">Idioma</Label>
                    <Input
                      id="tpl-language"
                      placeholder="es_CO"
                      value={formState.language}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, language: e.target.value }))
                      }
                      className="bg-background font-mono text-sm"
                      maxLength={20}
                    />
                  </div>
                </div>
              </div>

              {/* Anticipación por defecto */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="tpl-offset">Anticipación por defecto (minutos)</Label>
                  {formState.default_offset_minutes !== "" && (
                    <span className="text-xs text-muted-foreground">
                      {formatOffsetReadable(Number(formState.default_offset_minutes) || 0)}
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    id="tpl-offset"
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Opcional (ej: 1440 para 24h)"
                    value={formState.default_offset_minutes}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        default_offset_minutes: e.target.value,
                      }))
                    }
                    className="sm:max-w-[220px]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {OFFSET_PRESETS.map((preset) => (
                      <Button
                        key={preset.minutes}
                        type="button"
                        variant={
                          formState.default_offset_minutes === String(preset.minutes)
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        className="h-9 text-xs"
                        onClick={() =>
                          setFormState((prev) => ({
                            ...prev,
                            default_offset_minutes: String(preset.minutes),
                          }))
                        }
                      >
                        {preset.label}
                      </Button>
                    ))}
                    <Button
                      type="button"
                      variant={
                        formState.default_offset_minutes === "" ? "secondary" : "ghost"
                      }
                      size="sm"
                      className="h-9 text-xs"
                      onClick={() =>
                        setFormState((prev) => ({ ...prev, default_offset_minutes: "" }))
                      }
                    >
                      Sin defecto
                    </Button>
                  </div>
                </div>
              </div>

              {/* Mapeo de variables JSON */}
              <div className="rounded-lg border p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label
                    htmlFor="tpl-variable-mapping"
                    className="text-sm font-medium flex items-center gap-1.5"
                  >
                    <Code2 className="h-4 w-4 text-primary" />
                    Mapeo de variables (`variable_mapping`)
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        handleApplyMappingPreset([
                          "first_name",
                          "title",
                          "date_time",
                          "location",
                        ])
                      }
                    >
                      Preset Reunión (4)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        handleApplyMappingPreset([
                          "first_name",
                          "title",
                          "date_time",
                          "location",
                          "ministry_name",
                        ])
                      }
                    >
                      Con ministerio (5)
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleApplyMappingPreset(null)}
                    >
                      Vacío
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">
                    Tokens soportados (clic para añadir al arreglo{" "}
                    <code className="font-mono">body</code>):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORTED_TOKENS.map((item) => (
                      <button
                        key={item.token}
                        type="button"
                        onClick={() => handleAppendTokenToMapping(item.token)}
                        className="inline-flex items-center gap-1 rounded-md border bg-muted/50 hover:bg-accent px-2 py-0.5 text-[11px] transition-colors"
                        title={`Agregar ${item.token} (${item.label})`}
                      >
                        <code className="font-mono font-semibold text-primary">
                          {item.token}
                        </code>
                        <span className="text-muted-foreground">· {item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <Textarea
                  id="tpl-variable-mapping"
                  rows={5}
                  placeholder='{ "body": ["first_name", "title", "date_time", "location"] }'
                  value={formState.variable_mapping_json}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      variable_mapping_json: e.target.value,
                    }))
                  }
                  className="font-mono text-xs"
                />

                {parsedJsonPreview.error ? (
                  <p className="text-xs text-destructive">{parsedJsonPreview.error}</p>
                ) : (
                  Array.isArray(parsedJsonPreview.value?.body) &&
                  parsedJsonPreview.value.body.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-muted-foreground">
                        Vista previa parámetros:
                      </span>
                      {parsedJsonPreview.value.body.map((token, idx) => (
                        <Badge
                          key={`${idx}-${String(token)}`}
                          variant="secondary"
                          className="text-[11px] font-mono font-normal"
                        >
                          {`{{${idx + 1}}}`} → {String(token)}
                        </Badge>
                      ))}
                    </div>
                  )
                )}
              </div>

              {/* Estado y Modo prueba */}
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="tpl-is-active" className="text-sm font-medium cursor-pointer">
                      Plantilla Activa
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Solo las plantillas activas son procesadas por el motor de recordatorios.
                    </p>
                  </div>
                  <Switch
                    id="tpl-is-active"
                    checked={formState.is_active}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, is_active: checked }))
                    }
                  />
                </div>

                <div className="rounded-lg border p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5 pr-4">
                      <Label
                        htmlFor="tpl-is-test-mode"
                        className="text-sm font-medium cursor-pointer flex items-center gap-1.5"
                      >
                        <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        Modo Prueba (Sandbox)
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Redirige los envíos únicamente a los teléfonos de prueba configurados abajo en lugar de los asistentes reales.
                      </p>
                    </div>
                    <Switch
                      id="tpl-is-test-mode"
                      checked={formState.is_test_mode}
                      onCheckedChange={(checked) =>
                        setFormState((prev) => ({ ...prev, is_test_mode: checked }))
                      }
                    />
                  </div>

                  {formState.is_test_mode && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="tpl-test-recipients" className="text-xs">
                          Teléfonos de prueba (separados por coma o salto de línea)
                        </Label>
                        <Badge variant="outline" className="text-[11px]">
                          {parsedTestRecipients.length}{" "}
                          {parsedTestRecipients.length === 1 ? "número" : "números"}
                        </Badge>
                      </div>
                      <Textarea
                        id="tpl-test-recipients"
                        rows={2}
                        placeholder="Ej: 573001234567, 573109876543"
                        value={formState.test_recipients_text}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            test_recipients_text: e.target.value,
                          }))
                        }
                        className="font-mono text-xs"
                      />
                      {parsedTestRecipients.length === 0 && (
                        <Alert className="bg-amber-500/10 border-amber-500/30 py-2">
                          <AlertDescription className="text-xs text-amber-800 dark:text-amber-300">
                            Agrega al menos un número con código de país para probar los envíos en modo sandbox.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  isSaving ||
                  !formState.display_name.trim() ||
                  !formState.meta_template_name.trim() ||
                  (!editingTemplate && !formState.notification_key.trim()) ||
                  Boolean(parsedJsonPreview.error)
                }
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {editingTemplate ? "Guardar Cambios" : "Crear Plantilla"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CONFIRMAR ELIMINACIÓN */}
      <AlertDialog
        open={Boolean(templateToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setTemplateToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar plantilla de notificación?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás a punto de eliminar el mapeo{" "}
              <span className="font-semibold text-foreground">
                "{templateToDelete?.display_name}"
              </span>{" "}
              (<code className="font-mono text-xs">{templateToDelete?.notification_key}</code>).
              Los recordatorios que dependan de esta clave no podrán enviarse hasta que se cree un nuevo mapeo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmDelete()
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Eliminar Plantilla
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
