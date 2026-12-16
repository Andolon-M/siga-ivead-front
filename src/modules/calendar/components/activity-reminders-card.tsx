import { useState } from "react"
import { Bell, Calendar, Clock, FlaskConical, Image as ImageIcon, Layers, Loader2, Pencil, Plus, Save, Trash2, Upload, X } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { massMessagingService } from "@/modules/mass-messaging/services/mass-messaging.service"
import type {
  SendTestReminderPayload,
  SendTestReminderResult,
} from "@/modules/settings/services/test-recipients.service"
import { SendTestReminderDialog } from "./send-test-reminder-dialog"

export const ALL_REMINDER_TARGETS_VALUE = "__ALL__"

export interface ActivityReminderItem {
  offset_minutes: number
  notification_key: string
  media_url?: string | null
  target_id?: string | null
  target_label?: string | null
  sent_count?: number
  total_logs?: number
}

export interface ActivityReminderTargetOption {
  value: string
  label: string
  badgeLabel?: string
  previewData?: Record<string, string>
  contextVariables?: TemplateContextVariable[]
  contextLabel?: string
}

export interface ActivityRemindersCardProps {
  title?: string
  description: string
  reminders: ActivityReminderItem[]
  loading: boolean
  saving: boolean
  canManage: boolean
  disabledNotice?: string | null
  defaultTemplateName: string
  defaultNewTemplateName: string
  contextLabel: string
  contextVariables: TemplateContextVariable[]
  previewData: Record<string, string>
  defaultImageUrl?: string | null
  defaultImageLabel?: string
  activityNoun?: string
  targetFieldLabel?: string
  targetFieldHint?: string
  targetOptions?: ActivityReminderTargetOption[]
  onPersist: (next: ActivityReminderItem[]) => Promise<boolean>
  onSendTest?: (
    payload: SendTestReminderPayload
  ) => Promise<{ message: string; data: SendTestReminderResult | null }>
}

function formatOffsetLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min antes`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) return `${hours} ${hours === 1 ? "hora" : "horas"} antes`
  return `${hours} h ${mins} min antes`
}

export function ActivityRemindersCard({
  title = "Recordatorios automáticos por WhatsApp",
  description,
  reminders,
  loading,
  saving,
  canManage,
  disabledNotice,
  defaultTemplateName,
  defaultNewTemplateName,
  contextLabel,
  contextVariables,
  previewData,
  defaultImageUrl,
  defaultImageLabel = "Portada",
  activityNoun = "esta actividad",
  targetFieldLabel = "Vincular recordatorio a",
  targetFieldHint = "Elige si se envía una sola vez antes del inicio del evento o para una sesión específica.",
  targetOptions,
  onPersist,
  onSendTest,
}: ActivityRemindersCardProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [testingReminder, setTestingReminder] = useState<ActivityReminderItem | null>(null)
  const [offsetValue, setOffsetValue] = useState("24")
  const [offsetUnit, setOffsetUnit] = useState<"hours" | "minutes">("hours")
  const [selectedTemplate, setSelectedTemplate] = useState(defaultTemplateName)
  const [selectedTargetId, setSelectedTargetId] = useState(ALL_REMINDER_TARGETS_VALUE)
  const [imageMode, setImageMode] = useState<"default" | "custom">("default")
  const [customMediaUrl, setCustomMediaUrl] = useState<string | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)

  const hasTargetSelector = Boolean(targetOptions && targetOptions.length > 1)
  const activeTargetOption = targetOptions?.find((opt) => opt.value === selectedTargetId)
  const effectivePreviewData = activeTargetOption?.previewData ?? previewData
  const effectiveContextVariables = activeTargetOption?.contextVariables ?? contextVariables
  const effectiveContextLabel = activeTargetOption?.contextLabel ?? contextLabel

  const canEditList = canManage && !disabledNotice

  const resetForm = () => {
    setEditingIndex(null)
    setOffsetValue("24")
    setOffsetUnit("hours")
    setSelectedTemplate(defaultTemplateName)
    setSelectedTargetId(ALL_REMINDER_TARGETS_VALUE)
    setImageMode("default")
    setCustomMediaUrl(null)
    setFormOpen(false)
  }

  const openCreateForm = () => {
    setEditingIndex(null)
    setOffsetValue("24")
    setOffsetUnit("hours")
    setSelectedTemplate(defaultTemplateName)
    setSelectedTargetId(ALL_REMINDER_TARGETS_VALUE)
    setImageMode("default")
    setCustomMediaUrl(null)
    setFormOpen(true)
  }

  const openEditForm = (index: number) => {
    const target = reminders[index]
    if (!target) return
    setEditingIndex(index)
    if (target.offset_minutes >= 60 && target.offset_minutes % 60 === 0) {
      setOffsetValue(String(target.offset_minutes / 60))
      setOffsetUnit("hours")
    } else {
      setOffsetValue(String(target.offset_minutes))
      setOffsetUnit("minutes")
    }
    setSelectedTemplate(target.notification_key)
    setSelectedTargetId(target.target_id ? String(target.target_id) : ALL_REMINDER_TARGETS_VALUE)
    if (target.media_url) {
      setImageMode("custom")
      setCustomMediaUrl(target.media_url)
    } else {
      setImageMode("default")
      setCustomMediaUrl(null)
    }
    setFormOpen(true)
  }

  const handleUploadCustomImage = async (file: File | null) => {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona un archivo de imagen válido (JPG, PNG o WebP)")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("La imagen no debe superar los 10 MB")
      return
    }
    try {
      setUploadingImage(true)
      const result = await massMessagingService.uploadMedia(file)
      setCustomMediaUrl(result.url)
      toast.success("Imagen cargada correctamente")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo subir la imagen")
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSubmitReminderForm = async () => {
    const raw = Number(offsetValue)
    if (!Number.isFinite(raw) || raw <= 0 || !Number.isInteger(raw)) {
      toast.error("Ingresa una anticipación entera mayor a 0")
      return
    }
    const tpl = selectedTemplate.trim()
    if (!tpl) {
      toast.error("Selecciona o crea una plantilla de WhatsApp")
      return
    }
    if (imageMode === "custom" && !customMediaUrl) {
      toast.error(`Sube la imagen personalizada o elige usar ${defaultImageLabel.toLowerCase()}`)
      return
    }
    const offsetMinutes = offsetUnit === "hours" ? raw * 60 : raw
    const resolvedTargetId =
      hasTargetSelector && selectedTargetId !== ALL_REMINDER_TARGETS_VALUE
        ? selectedTargetId
        : null

    const conflict = reminders.find(
      (r, idx) =>
        idx !== editingIndex &&
        r.offset_minutes === offsetMinutes &&
        r.notification_key === tpl &&
        (r.target_id ?? null) === resolvedTargetId
    )
    if (conflict) {
      toast.info(
        hasTargetSelector
          ? resolvedTargetId === null
            ? "Ya existe un recordatorio del evento con esa misma anticipación y plantilla"
            : "Ya existe un recordatorio con esa misma anticipación y plantilla para esa sesión"
          : "Ya existe un recordatorio con esa misma anticipación y plantilla"
      )
      return
    }

    const nextItem: ActivityReminderItem = {
      offset_minutes: offsetMinutes,
      notification_key: tpl,
      media_url: imageMode === "custom" ? customMediaUrl : null,
      target_id: resolvedTargetId,
      target_label: activeTargetOption?.badgeLabel ?? activeTargetOption?.label ?? null,
      ...(editingIndex !== null
        ? {
            sent_count: reminders[editingIndex]?.sent_count,
            total_logs: reminders[editingIndex]?.total_logs,
          }
        : {}),
    }

    const updated = (
      editingIndex !== null
        ? reminders.map((item, idx) => (idx === editingIndex ? nextItem : item))
        : [...reminders, nextItem]
    ).sort((a, b) => {
      const aGen = (a.target_id ?? null) === null
      const bGen = (b.target_id ?? null) === null
      if (aGen !== bGen) return aGen ? -1 : 1
      return b.offset_minutes - a.offset_minutes
    })

    const ok = await onPersist(updated)
    if (ok) {
      resetForm()
    }
  }

  const handleRemoveReminder = async (index: number) => {
    const updated = reminders.filter((_, idx) => idx !== index)
    const ok = await onPersist(updated)
    if (ok) {
      if (editingIndex === index) {
        resetForm()
      } else if (editingIndex !== null && index < editingIndex) {
        setEditingIndex(editingIndex - 1)
      }
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            {title}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {canEditList && !formOpen ? (
          <Button type="button" size="sm" onClick={openCreateForm} disabled={saving}>
            <Plus className="h-4 w-4 mr-1.5" />
            Nuevo recordatorio
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-6">
        {disabledNotice ? (
          <Alert>
            <AlertDescription>{disabledNotice}</AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando recordatorios configurados...
          </div>
        ) : (
          <>
            {/* Lista de recordatorios programados */}
            <div className="space-y-2.5">
              <Label className="text-sm font-medium">
                Recordatorios programados ({reminders.length})
              </Label>

              {reminders.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  Aún no hay recordatorios programados para {activityNoun}. Haz clic en{" "}
                  <strong>Nuevo recordatorio</strong> para configurar la anticipación, plantilla e imagen.
                </div>
              ) : (
                <div className="space-y-2">
                  {reminders.map((rem, index) => {
                    const isEditingThis = formOpen && editingIndex === index
                    return (
                      <div
                        key={`${rem.target_id ?? "all"}:${rem.offset_minutes}:${rem.notification_key}:${index}`}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 bg-card transition-colors ${
                          isEditingThis ? "ring-2 ring-primary/40 border-primary" : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <Clock className="h-4 w-4 text-primary shrink-0" />
                          <span className="font-medium text-sm">
                            {formatOffsetLabel(rem.offset_minutes)}
                          </span>
                          {hasTargetSelector ? (() => {
                            const matchedOpt = targetOptions?.find(
                              (opt) => opt.value === (rem.target_id ?? ALL_REMINDER_TARGETS_VALUE)
                            )
                            const isSpecific = Boolean(rem.target_id)
                            const badgeText =
                              matchedOpt?.badgeLabel ||
                              rem.target_label ||
                              (isSpecific ? `Sesión #${rem.target_id}` : "Evento")
                            return (
                              <Badge
                                variant="outline"
                                className={
                                  isSpecific
                                    ? "text-xs bg-primary/5 text-primary border-primary/25 gap-1"
                                    : "text-xs bg-muted/40 text-foreground gap-1"
                                }
                              >
                                {isSpecific ? (
                                  <Calendar className="h-3 w-3 shrink-0" />
                                ) : (
                                  <Layers className="h-3 w-3 shrink-0" />
                                )}
                                <span className="truncate max-w-[240px]">{badgeText}</span>
                              </Badge>
                            )
                          })() : null}
                          <Badge variant="secondary" className="font-mono text-xs">
                            {rem.notification_key}
                          </Badge>
                          {rem.media_url ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2 py-0.5 text-[11px] text-foreground">
                              <img
                                src={rem.media_url}
                                alt="Imagen personalizada"
                                className="h-4 w-4 rounded object-cover"
                              />
                              Imagen personalizada
                            </span>
                          ) : defaultImageUrl ? (
                            <span className="inline-flex items-center gap-1 rounded-full border bg-muted/20 px-2 py-0.5 text-[11px] text-muted-foreground">
                              <ImageIcon className="h-3 w-3" />
                              {defaultImageLabel}
                            </span>
                          ) : null}
                          {rem.sent_count ? (
                            <Badge
                              variant="outline"
                              className="text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                            >
                              {rem.sent_count} enviado(s) · {rem.total_logs ?? 0} destinatarios
                            </Badge>
                          ) : null}
                        </div>
                        {canManage ? (
                          <div className="flex items-center gap-1">
                            {onSendTest ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setTestingReminder(rem)}
                                disabled={saving}
                                title="Enviar un mensaje de prueba por WhatsApp con este recordatorio"
                              >
                                <FlaskConical className="h-3.5 w-3.5 mr-1 text-primary" />
                                Probar
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditForm(index)}
                              disabled={saving || Boolean(rem.sent_count)}
                              title={
                                rem.sent_count
                                  ? "Este recordatorio ya fue enviado y no se puede editar"
                                  : "Editar anticipación, plantilla o imagen de este recordatorio"
                              }
                            >
                              <Pencil className="h-3.5 w-3.5 mr-1" />
                              Editar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={saving}
                              onClick={() => void handleRemoveReminder(index)}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Quitar
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Formulario dedicado para crear o editar un recordatorio */}
            {canEditList && formOpen ? (
              <div className="rounded-lg border bg-muted/20 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b pb-2.5">
                  <div>
                    <p className="text-sm font-semibold">
                      {editingIndex !== null
                        ? "Editar recordatorio"
                        : `Nuevo recordatorio para ${activityNoun}`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Configura la anticipación, la plantilla de WhatsApp y la imagen exclusivas para este recordatorio.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={resetForm}
                    disabled={saving}
                    title="Cerrar"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {hasTargetSelector ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs">{targetFieldLabel}</Label>
                    <Select
                      value={selectedTargetId}
                      onValueChange={setSelectedTargetId}
                      disabled={saving}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {targetOptions!.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">{targetFieldHint}</p>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Anticipación</Label>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={offsetValue}
                      onChange={(e) => setOffsetValue(e.target.value)}
                      placeholder="24"
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Unidad</Label>
                    <Select
                      value={offsetUnit}
                      onValueChange={(v) => setOffsetUnit(v as "hours" | "minutes")}
                      disabled={saving}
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
                </div>

                <WhatsAppTemplatePicker
                  value={selectedTemplate}
                  onChange={setSelectedTemplate}
                  contextVariables={effectiveContextVariables}
                  previewData={effectivePreviewData}
                  previewMediaUrl={imageMode === "custom" ? customMediaUrl : defaultImageUrl}
                  defaultNewTemplateName={defaultNewTemplateName}
                  contextLabel={effectiveContextLabel}
                  label="Plantilla de WhatsApp para este recordatorio"
                  disabled={saving}
                />

                {/* Imagen para plantillas con encabezado multimedia */}
                <div className="rounded-md border bg-background p-3 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <Label className="text-xs font-medium flex items-center gap-1.5">
                        <ImageIcon className="h-3.5 w-3.5 text-primary" />
                        Imagen del recordatorio (si la plantilla usa encabezado con imagen)
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Elige si enviar {defaultImageLabel.toLowerCase()} o subir una imagen diferente exclusiva para este recordatorio.
                      </p>
                    </div>
                    <Select
                      value={imageMode}
                      onValueChange={(v) => setImageMode(v as "default" | "custom")}
                      disabled={saving}
                    >
                      <SelectTrigger className="w-full sm:w-[230px] h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">Usar {defaultImageLabel.toLowerCase()}</SelectItem>
                        <SelectItem value="custom">Subir imagen diferente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {imageMode === "default" ? (
                    defaultImageUrl ? (
                      <div className="flex items-center gap-3 rounded-md border bg-muted/20 p-2">
                        <img
                          src={defaultImageUrl}
                          alt={defaultImageLabel}
                          className="h-12 w-12 rounded object-cover border shrink-0"
                        />
                        <p className="text-xs text-muted-foreground">
                          Se enviará automáticamente {defaultImageLabel.toLowerCase()}.
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        No hay una portada cargada. Si tu plantilla requiere encabezado de imagen, selecciona <strong>Subir imagen diferente</strong> o añade una portada.
                      </p>
                    )
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingImage || saving}
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null
                            void handleUploadCustomImage(file)
                            e.target.value = ""
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploadingImage || saving}
                          asChild
                        >
                          <span className="cursor-pointer">
                            {uploadingImage ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5 mr-1.5" />
                            )}
                            {uploadingImage ? "Subiendo imagen..." : "Subir imagen"}
                          </span>
                        </Button>
                      </label>

                      {customMediaUrl ? (
                        <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-2 py-1">
                          <img
                            src={customMediaUrl}
                            alt="Vista previa de imagen personalizada"
                            className="h-10 w-10 rounded object-cover border"
                          />
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            Imagen lista
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => setCustomMediaUrl(null)}
                            disabled={saving}
                            title="Quitar imagen"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          Formatos soportados: JPG, PNG o WebP (máx. 10 MB).
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Guardar directamente al pie del formulario */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSubmitReminderForm()}
                    disabled={saving || uploadingImage}
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-1.5" />
                    )}
                    {editingIndex !== null ? "Guardar cambios" : "Guardar recordatorio"}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      {onSendTest && testingReminder ? (
        <SendTestReminderDialog
          open={Boolean(testingReminder)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setTestingReminder(null)
          }}
          templateKey={testingReminder.notification_key}
          reminderLabel={
            testingReminder.target_label
              ? `${formatOffsetLabel(testingReminder.offset_minutes)} · ${testingReminder.target_label}`
              : formatOffsetLabel(testingReminder.offset_minutes)
          }
          mediaUrl={testingReminder.media_url ?? null}
          sessionId={testingReminder.target_id ?? null}
          onSendTest={onSendTest}
        />
      ) : null}
    </Card>
  )
}
