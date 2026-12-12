import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import {
  AlertCircle,
  Bell,
  Clock,
  Edit2,
  Globe,
  ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import { Switch } from "@/shared/components/ui/switch"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Badge } from "@/shared/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { settingsService } from "../services/settings.service"
import {
  MEMBER_STATUS_OPTIONS,
  type AvailableMetaTemplate,
  type SettingsMemberStatus,
  type SpecialServiceType,
} from "../types"

interface SpecialServiceTypesTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
])
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB

const BADGE_COLOR_PRESETS = [
  "#6366f1",
  "#2563eb",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
]

const REMINDER_PRESETS: ReadonlyArray<{ label: string; minutes: number | null }> = [
  { label: "Sin recordatorio", minutes: null },
  { label: "30 min", minutes: 30 },
  { label: "1 hora", minutes: 60 },
  { label: "2 horas", minutes: 120 },
  { label: "12 horas", minutes: 720 },
  { label: "24 horas", minutes: 1440 },
  { label: "48 horas", minutes: 2880 },
]

function slugifyPreview(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150)
}

function formatReminderOffset(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "Sin recordatorio"
  if (minutes === 0) return "Al inicio del culto (0 min)"

  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60

  if (hours > 0 && mins > 0) {
    return `${hours} h ${mins} min antes (${minutes} min)`
  }
  if (hours > 0) {
    return `${hours} ${hours === 1 ? "hora" : "horas"} antes (${minutes} min)`
  }
  return `${mins} min antes`
}

function getMemberStatusLabel(status: SettingsMemberStatus): string {
  return MEMBER_STATUS_OPTIONS.find((opt) => opt.value === status)?.label ?? status
}

interface SpecialServiceFormState {
  name: string
  slug: string
  description: string
  badge_color: string
  reminder_hours: string
  reminder_minutes: string
  notification_key: string
  default_is_public: boolean
  default_audience_statuses: SettingsMemberStatus[]
  show_in_landing: boolean
  is_active: boolean
}

const INITIAL_FORM_STATE: SpecialServiceFormState = {
  name: "",
  slug: "",
  description: "",
  badge_color: "#6366f1",
  reminder_hours: "24",
  reminder_minutes: "0",
  notification_key: "",
  default_is_public: true,
  default_audience_statuses: [],
  show_in_landing: true,
  is_active: true,
}

export function SpecialServiceTypesTab({
  canManage,
  onCountChange,
}: SpecialServiceTypesTabProps) {
  const [types, setTypes] = useState<SpecialServiceType[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [togglingLandingIds, setTogglingLandingIds] = useState<Record<string, boolean>>({})
  const [availableMetaTemplates, setAvailableMetaTemplates] = useState<AvailableMetaTemplate[]>([])

  // Modal crear/editar
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingType, setEditingType] = useState<SpecialServiceType | null>(null)
  const [formState, setFormState] = useState<SpecialServiceFormState>(INITIAL_FORM_STATE)
  const [useManualNotificationKey, setUseManualNotificationKey] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Confirmación eliminar
  const [typeToDelete, setTypeToDelete] = useState<SpecialServiceType | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadTypes = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await settingsService.getSpecialServiceTypes()
      setTypes(data)
      onCountChange?.(data.length)
    } catch (err) {
      console.error("Error al cargar tipos de cultos especiales:", err)
      setError("No se pudieron cargar los tipos de cultos especiales.")
    } finally {
      setIsLoading(false)
    }
  }, [onCountChange])

  useEffect(() => {
    loadTypes()
    void settingsService.getAvailableMetaTemplates().then(setAvailableMetaTemplates)
  }, [loadTypes])

  // Limpiar ObjectURL al desmontar o cambiar archivo
  useEffect(() => {
    if (!imageFile) return
    const objectUrl = URL.createObjectURL(imageFile)
    setImagePreviewUrl(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
    }
  }, [imageFile])

  const filteredTypes = useMemo(() => {
    if (!searchTerm.trim()) return types
    const term = searchTerm.toLowerCase().trim()
    return types.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term) ||
        (item.description?.toLowerCase().includes(term) ?? false) ||
        (item.notification_key?.toLowerCase().includes(term) ?? false)
    )
  }, [types, searchTerm])

  const computedTotalReminderMinutes = useMemo<number | null>(() => {
    const hRaw = formState.reminder_hours.trim()
    const mRaw = formState.reminder_minutes.trim()
    if (hRaw === "" && mRaw === "") return null

    const h = hRaw === "" ? 0 : Number(hRaw)
    const m = mRaw === "" ? 0 : Number(mRaw)
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null
    return Math.floor(h) * 60 + Math.floor(m)
  }, [formState.reminder_hours, formState.reminder_minutes])

  const handleOpenCreate = () => {
    setEditingType(null)
    setFormState(INITIAL_FORM_STATE)
    setUseManualNotificationKey(false)
    setImageFile(null)
    setImagePreviewUrl(null)
    setRemoveImage(false)
    if (fileInputRef.current) fileInputRef.current.value = ""
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (item: SpecialServiceType) => {
    const totalMinutes = item.default_reminder_offset_minutes
    const reminderHours =
      totalMinutes !== null && totalMinutes !== undefined
        ? String(Math.floor(totalMinutes / 60))
        : ""
    const reminderMinutes =
      totalMinutes !== null && totalMinutes !== undefined
        ? String(totalMinutes % 60)
        : ""

    const existingKey = item.notification_key ?? ""
    const isCustomKey =
      Boolean(existingKey) &&
      availableMetaTemplates.length > 0 &&
      !availableMetaTemplates.some((tpl) => tpl.name === existingKey)

    setEditingType(item)
    setUseManualNotificationKey(isCustomKey)
    setFormState({
      name: item.name,
      slug: item.slug,
      description: item.description ?? "",
      badge_color: item.badge_color || "#6366f1",
      reminder_hours: reminderHours,
      reminder_minutes: reminderMinutes,
      notification_key: existingKey,
      default_is_public: item.default_is_public,
      default_audience_statuses: item.default_audience_statuses ?? [],
      show_in_landing: item.show_in_landing,
      is_active: item.is_active,
    })
    setImageFile(null)
    setImagePreviewUrl(item.default_image_url)
    setRemoveImage(false)
    if (fileInputRef.current) fileInputRef.current.value = ""
    setIsDialogOpen(true)
  }

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      toast.error("Formato no permitido. Solo se aceptan imágenes JPG, PNG, WEBP o GIF.")
      e.target.value = ""
      return
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error("La imagen excede el tamaño máximo permitido de 5 MB.")
      e.target.value = ""
      return
    }

    setImageFile(file)
    setRemoveImage(false)
  }

  const handleClearImage = () => {
    setImageFile(null)
    setImagePreviewUrl(null)
    if (editingType?.default_image_url) {
      setRemoveImage(true)
    }
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleApplyReminderPreset = (minutes: number | null) => {
    if (minutes === null) {
      setFormState((prev) => ({
        ...prev,
        reminder_hours: "",
        reminder_minutes: "",
      }))
      return
    }
    setFormState((prev) => ({
      ...prev,
      reminder_hours: String(Math.floor(minutes / 60)),
      reminder_minutes: String(minutes % 60),
    }))
  }

  const toggleAudienceStatus = (status: SettingsMemberStatus) => {
    setFormState((prev) => {
      const exists = prev.default_audience_statuses.includes(status)
      return {
        ...prev,
        default_audience_statuses: exists
          ? prev.default_audience_statuses.filter((s) => s !== status)
          : [...prev.default_audience_statuses, status],
      }
    })
  }

  const handleToggleShowInLanding = async (item: SpecialServiceType, checked: boolean) => {
    if (!canManage) return

    setTogglingLandingIds((prev) => ({ ...prev, [item.id]: true }))
    try {
      const updated = await settingsService.updateSpecialServiceType(item.id, {
        show_in_landing: checked,
      })
      setTypes((prev) => prev.map((t) => (t.id === item.id ? updated : t)))
    } catch (err) {
      console.error("Error al actualizar visibilidad en landing:", err)
    } finally {
      setTogglingLandingIds((prev) => ({ ...prev, [item.id]: false }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = formState.name.trim()
    if (!trimmedName) {
      toast.error("El nombre del tipo de culto especial es requerido")
      return
    }

    const hRaw = formState.reminder_hours.trim()
    const mRaw = formState.reminder_minutes.trim()
    let reminderTotal: number | null = null

    if (hRaw !== "" || mRaw !== "") {
      const hours = hRaw === "" ? 0 : Number(hRaw)
      const mins = mRaw === "" ? 0 : Number(mRaw)
      if (
        !Number.isInteger(hours) ||
        !Number.isInteger(mins) ||
        hours < 0 ||
        mins < 0
      ) {
        toast.error("La anticipación del recordatorio debe contener números enteros positivos")
        return
      }
      reminderTotal = hours * 60 + mins
    }

    if (!formState.default_is_public && formState.default_audience_statuses.length === 0) {
      toast.error(
        "Selecciona al menos un estado de miembro para la audiencia o marca como público general"
      )
      return
    }

    setIsSaving(true)
    try {
      const trimmedSlug = formState.slug.trim()
      const audienceStatuses = formState.default_is_public
        ? null
        : formState.default_audience_statuses

      if (editingType) {
        await settingsService.updateSpecialServiceType(editingType.id, {
          name: trimmedName,
          ...(trimmedSlug ? { slug: trimmedSlug } : {}),
          description: formState.description.trim() || null,
          badge_color: formState.badge_color.trim() || "#6366f1",
          default_reminder_offset_minutes: reminderTotal,
          notification_key: formState.notification_key.trim() || null,
          default_is_public: formState.default_is_public,
          default_audience_statuses: audienceStatuses,
          show_in_landing: formState.show_in_landing,
          is_active: formState.is_active,
          imageFile,
          remove_image: !imageFile && removeImage,
        })
      } else {
        await settingsService.createSpecialServiceType({
          name: trimmedName,
          ...(trimmedSlug ? { slug: trimmedSlug } : {}),
          description: formState.description.trim() || null,
          badge_color: formState.badge_color.trim() || "#6366f1",
          default_reminder_offset_minutes: reminderTotal,
          notification_key: formState.notification_key.trim() || null,
          default_is_public: formState.default_is_public,
          default_audience_statuses: audienceStatuses,
          show_in_landing: formState.show_in_landing,
          is_active: formState.is_active,
          imageFile,
        })
      }

      setIsDialogOpen(false)
      await loadTypes()
    } catch (err) {
      console.error("Error al guardar tipo de culto especial:", err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!typeToDelete) return
    setIsDeleting(true)
    try {
      await settingsService.deleteSpecialServiceType(typeToDelete.id)
      setTypeToDelete(null)
      await loadTypes()
    } catch (err) {
      console.error("Error al eliminar tipo de culto especial:", err)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Tipos de Cultos Especiales
              </CardTitle>
              <CardDescription>
                Define plantillas con imagen predeterminada, color distintivo, anticipación de recordatorio, audiencia y visibilidad en la landing.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="icon"
                onClick={loadTypes}
                disabled={isLoading}
                title="Actualizar listado"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              {canManage && (
                <Button onClick={handleOpenCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Nuevo Tipo
                </Button>
              )}
            </div>
          </div>

          <div className="pt-3 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, slug o descripción..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Cargando tipos de cultos especiales...
              </p>
            </div>
          ) : error ? (
            <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={loadTypes}>
                Reintentar
              </Button>
            </div>
          ) : filteredTypes.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-xl space-y-3">
              <Sparkles className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">
                  No se encontraron tipos de cultos especiales
                </h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {searchTerm
                    ? `No hay coincidencias para "${searchTerm}".`
                    : "Crea tipos como Santa Cena, Vigilia, Culto de Jóvenes o Ayuno Congregacional."}
                </p>
              </div>
              {canManage && !searchTerm && (
                <Button variant="outline" size="sm" onClick={handleOpenCreate} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Crear primer tipo
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredTypes.map((item) => {
                const accentColor = item.badge_color || "#6366f1"
                const isToggling = Boolean(togglingLandingIds[item.id])

                return (
                  <Card
                    key={item.id}
                    className="overflow-hidden flex flex-col justify-between py-0 gap-0 hover:shadow-md transition-shadow"
                  >
                    <div>
                      {/* Banner / Vista previa de imagen */}
                      <div className="relative h-40 w-full bg-muted overflow-hidden border-b">
                        {item.default_image_url ? (
                          <img
                            src={item.default_image_url}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="h-full w-full flex flex-col items-center justify-center gap-1.5"
                            style={{
                              background: `linear-gradient(135deg, ${accentColor}28 0%, ${accentColor}10 100%)`,
                            }}
                          >
                            <ImageIcon
                              className="h-8 w-8 opacity-60"
                              style={{ color: accentColor }}
                            />
                            <span className="text-[11px] text-muted-foreground">
                              Sin imagen predeterminada
                            </span>
                          </div>
                        )}

                        {/* Estado arriba a la derecha */}
                        <div className="absolute top-2.5 right-2.5">
                          {item.is_active ? (
                            <Badge className="bg-emerald-600/90 text-white border-0 shadow-xs">
                              Activo
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="shadow-xs">
                              Inactivo
                            </Badge>
                          )}
                        </div>

                        {/* Badge de color abajo a la izquierda */}
                        <div className="absolute bottom-2.5 left-2.5">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
                            style={{ backgroundColor: accentColor }}
                          >
                            <span className="h-2 w-2 rounded-full bg-white/80" />
                            {item.name}
                          </span>
                        </div>
                      </div>

                      {/* Contenido */}
                      <div className="p-4 space-y-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-semibold text-base leading-tight truncate">
                              {item.name}
                            </h3>
                            <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                              {item.slug}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2 text-xs pt-1 border-t">
                          {/* Recordatorio */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              Recordatorio:
                            </span>
                            <span className="font-medium text-right">
                              {formatReminderOffset(item.default_reminder_offset_minutes)}
                            </span>
                          </div>

                          {/* Audiencia */}
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-muted-foreground inline-flex items-center gap-1.5 shrink-0 mt-0.5">
                              {item.default_is_public ? (
                                <Globe className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Users className="h-3.5 w-3.5 shrink-0" />
                              )}
                              Audiencia:
                            </span>
                            <div className="flex flex-wrap justify-end gap-1">
                              {item.default_is_public ? (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-normal bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                >
                                  Público general
                                </Badge>
                              ) : item.default_audience_statuses &&
                                item.default_audience_statuses.length > 0 ? (
                                item.default_audience_statuses.map((st) => (
                                  <Badge
                                    key={st}
                                    variant="secondary"
                                    className="text-[10px] font-normal"
                                  >
                                    {getMemberStatusLabel(st)}
                                  </Badge>
                                ))
                              ) : (
                                <Badge variant="secondary" className="text-[11px] font-normal">
                                  Restringido
                                </Badge>
                              )}
                            </div>
                          </div>

                          {/* Plantilla de WhatsApp opcional */}
                          {item.notification_key && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                                <Bell className="h-3.5 w-3.5 shrink-0" />
                                Plantilla:
                              </span>
                              <code className="text-[11px] font-mono bg-muted px-1.5 py-0.5 rounded truncate max-w-[170px]">
                                {item.notification_key}
                              </code>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer con switch landing + acciones */}
                    <CardFooter className="p-3.5 pt-3 border-t bg-muted/20 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          id={`landing-${item.id}`}
                          checked={item.show_in_landing}
                          disabled={!canManage || isToggling}
                          onCheckedChange={(checked) =>
                            handleToggleShowInLanding(item, checked)
                          }
                        />
                        <Label
                          htmlFor={`landing-${item.id}`}
                          className="text-xs font-medium cursor-pointer select-none"
                        >
                          Mostrar en landing
                        </Label>
                        {isToggling && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => handleOpenEdit(item)}
                            title="Editar tipo de culto"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setTypeToDelete(item)}
                            title="Eliminar tipo de culto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Diálogo Crear / Editar Tipo de Culto Especial */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0">
          <form onSubmit={handleSubmit} className="flex flex-col max-h-[90vh]">
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle>
                {editingType ? "Editar Tipo de Culto Especial" : "Nuevo Tipo de Culto Especial"}
              </DialogTitle>
              <DialogDescription>
                Configura la apariencia, recordatorios por defecto y audiencia para este tipo de culto.
              </DialogDescription>
            </DialogHeader>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Imagen predeterminada (MinIO) */}
              <div className="space-y-2">
                <Label>Imagen predeterminada (JPG, PNG, WEBP o GIF — máx. 5 MB)</Label>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="relative h-32 w-full sm:w-52 rounded-lg border bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                    {imagePreviewUrl ? (
                      <>
                        <img
                          src={imagePreviewUrl}
                          alt="Vista previa"
                          className="h-full w-full object-cover"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full"
                          onClick={handleClearImage}
                          title="Quitar imagen"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <div className="text-center p-3 text-muted-foreground">
                        <ImageIcon className="h-7 w-7 mx-auto mb-1 opacity-50" />
                        <p className="text-[11px]">Sin imagen</p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 flex-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleSelectImage}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {imagePreviewUrl ? "Cambiar imagen" : "Subir imagen"}
                      </Button>
                      {imagePreviewUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={handleClearImage}
                        >
                          Quitar imagen
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Se almacena automáticamente en MinIO y se usará como portada sugerida al crear cultos especiales de este tipo.
                    </p>
                    {imageFile && (
                      <p className="text-xs text-primary font-medium truncate">
                        Archivo seleccionado: {imageFile.name} (
                        {(imageFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Nombre y Slug */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sst-name">
                    Nombre <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="sst-name"
                    placeholder="Ej: Santa Cena, Vigilia, Culto Misionero"
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, name: e.target.value }))
                    }
                    maxLength={150}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="sst-slug">Slug identificador (opcional)</Label>
                  <Input
                    id="sst-slug"
                    placeholder={
                      formState.name
                        ? slugifyPreview(formState.name) || "santa-cena"
                        : "Se genera automáticamente"
                    }
                    value={formState.slug}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, slug: e.target.value }))
                    }
                    maxLength={150}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Descripción */}
              <div className="space-y-1.5">
                <Label htmlFor="sst-description">Descripción</Label>
                <Textarea
                  id="sst-description"
                  placeholder="Propósito, recomendaciones o descripción general que aparecerá por defecto..."
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                  rows={2}
                  maxLength={5000}
                />
              </div>

              {/* Color del Badge */}
              <div className="space-y-2">
                <Label>Color distintivo (Badge)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Selector de color del badge"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(formState.badge_color)
                          ? formState.badge_color
                          : "#6366f1"
                      }
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, badge_color: e.target.value }))
                      }
                      className="h-9 w-11 rounded-md border bg-background p-1 cursor-pointer"
                    />
                    <Input
                      value={formState.badge_color}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, badge_color: e.target.value }))
                      }
                      placeholder="#6366f1"
                      maxLength={30}
                      className="w-28 font-mono text-xs h-9"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {BADGE_COLOR_PRESETS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() =>
                          setFormState((prev) => ({ ...prev, badge_color: color }))
                        }
                        className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                          formState.badge_color.toLowerCase() === color.toLowerCase()
                            ? "border-foreground scale-110"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>

                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-white ml-auto"
                    style={{ backgroundColor: formState.badge_color || "#6366f1" }}
                  >
                    {formState.name.trim() || "Vista previa"}
                  </span>
                </div>
              </div>

              {/* Anticipación de recordatorio */}
              <div className="space-y-2.5 rounded-lg border p-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-primary" />
                    Anticipación de recordatorio por defecto
                  </Label>
                  <Badge variant="outline" className="text-xs font-normal">
                    {formatReminderOffset(computedTotalReminderMinutes)}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {REMINDER_PRESETS.map((preset) => {
                    const isSelected = computedTotalReminderMinutes === preset.minutes
                    return (
                      <Button
                        key={preset.label}
                        type="button"
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        className="h-7 text-xs px-2.5"
                        onClick={() => handleApplyReminderPreset(preset.minutes)}
                      >
                        {preset.label}
                      </Button>
                    )
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="sst-reminder-hours" className="text-xs text-muted-foreground">
                      Horas antes
                    </Label>
                    <Input
                      id="sst-reminder-hours"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Ej: 24"
                      value={formState.reminder_hours}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          reminder_hours: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sst-reminder-minutes" className="text-xs text-muted-foreground">
                      Minutos adicionales
                    </Label>
                    <Input
                      id="sst-reminder-minutes"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Ej: 0"
                      value={formState.reminder_minutes}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          reminder_minutes: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Plantilla de WhatsApp (Meta) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="sst-notification-key">
                    Plantilla de WhatsApp (opcional)
                  </Label>
                  {availableMetaTemplates.length > 0 && (
                    <Badge variant="secondary" className="text-[11px] font-normal">
                      {availableMetaTemplates.length} aprobadas en Meta
                    </Badge>
                  )}
                </div>

                {availableMetaTemplates.length > 0 ? (
                  <>
                    <Select
                      value={
                        useManualNotificationKey
                          ? "__MANUAL__"
                          : formState.notification_key
                            ? availableMetaTemplates.some(
                                (tpl) => tpl.name === formState.notification_key
                              )
                              ? formState.notification_key
                              : "__MANUAL__"
                            : "__NONE__"
                      }
                      onValueChange={(val) => {
                        if (val === "__NONE__") {
                          setUseManualNotificationKey(false)
                          setFormState((prev) => ({ ...prev, notification_key: "" }))
                        } else if (val === "__MANUAL__") {
                          setUseManualNotificationKey(true)
                          setFormState((prev) => ({
                            ...prev,
                            notification_key: availableMetaTemplates.some(
                              (tpl) => tpl.name === prev.notification_key
                            )
                              ? ""
                              : prev.notification_key,
                          }))
                        } else {
                          setUseManualNotificationKey(false)
                          setFormState((prev) => ({ ...prev, notification_key: val }))
                        }
                      }}
                    >
                      <SelectTrigger id="sst-notification-key" className="w-full min-w-0">
                        <SelectValue
                          className="truncate"
                          placeholder="Selecciona una plantilla aprobada de Meta..."
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">Sin plantilla asignada</SelectItem>
                        {availableMetaTemplates.map((tpl) => (
                          <SelectItem key={`${tpl.id}-${tpl.language}`} value={tpl.name}>
                            {tpl.name} ({tpl.language})
                          </SelectItem>
                        ))}
                        <SelectItem value="__MANUAL__">
                          Escribir nombre manualmente...
                        </SelectItem>
                      </SelectContent>
                    </Select>

                    {(useManualNotificationKey ||
                      (Boolean(formState.notification_key) &&
                        !availableMetaTemplates.some(
                          (tpl) => tpl.name === formState.notification_key
                        ))) && (
                      <Input
                        placeholder="Ej: recordatorio_culto_especial"
                        value={formState.notification_key}
                        onChange={(e) =>
                          setFormState((prev) => ({
                            ...prev,
                            notification_key: e.target.value,
                          }))
                        }
                        maxLength={100}
                        className="font-mono text-xs"
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Input
                      id="sst-notification-key"
                      placeholder="Ej: recordatorio_culto_especial"
                      value={formState.notification_key}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          notification_key: e.target.value,
                        }))
                      }
                      maxLength={100}
                      className="font-mono text-xs"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      No se detectaron plantillas de Meta disponibles; puedes ingresar el nombre de la plantilla manualmente.
                    </p>
                  </>
                )}
              </div>

              {/* Audiencia por defecto */}
              <div className="space-y-3 rounded-lg border p-3.5">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="sst-public" className="text-sm font-medium cursor-pointer">
                      Público general
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Si se desactiva, podrás limitar la audiencia por estado de miembro.
                    </p>
                  </div>
                  <Switch
                    id="sst-public"
                    checked={formState.default_is_public}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({
                        ...prev,
                        default_is_public: checked,
                      }))
                    }
                  />
                </div>

                {!formState.default_is_public && (
                  <div className="pt-2 border-t space-y-2">
                    <p className="text-xs font-medium">
                      Estados de miembro permitidos <span className="text-destructive">*</span>
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {MEMBER_STATUS_OPTIONS.map((option) => {
                        const checked = formState.default_audience_statuses.includes(
                          option.value
                        )
                        return (
                          <label
                            key={option.value}
                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                              checked
                                ? "bg-primary/5 border-primary/40"
                                : "hover:bg-accent/50"
                            }`}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleAudienceStatus(option.value)}
                              className="mt-0.5"
                            />
                            <div className="space-y-0.5">
                              <p className="text-xs font-medium leading-none">
                                {option.label}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {option.description}
                              </p>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Visibilidad y Estado */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-3">
                    <Label htmlFor="sst-landing" className="text-sm font-medium cursor-pointer">
                      Mostrar en landing
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Visible en la página pública
                    </p>
                  </div>
                  <Switch
                    id="sst-landing"
                    checked={formState.show_in_landing}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, show_in_landing: checked }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-3">
                    <Label htmlFor="sst-active" className="text-sm font-medium cursor-pointer">
                      Tipo activo
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Disponible para nuevos cultos
                    </p>
                  </div>
                  <Switch
                    id="sst-active"
                    checked={formState.is_active}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, is_active: checked }))
                    }
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="p-4 border-t bg-muted/20 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving || !formState.name.trim()}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {editingType ? "Guardar Cambios" : "Crear Tipo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Confirmar Eliminación */}
      <AlertDialog
        open={Boolean(typeToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setTypeToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar tipo de culto especial?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará{" "}
              <span className="font-semibold text-foreground">
                "{typeToDelete?.name}"
              </span>{" "}
              del catálogo de tipos disponibles. Los cultos especiales ya creados con este tipo conservarán su historial.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirmDelete()
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Eliminar Tipo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
