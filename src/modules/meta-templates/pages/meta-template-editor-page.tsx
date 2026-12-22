import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  MessageSquareText,
  Save,
} from "lucide-react"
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
import { useLayoutHeader } from "@/shared/contexts/layout-header-context"
import { TemplateComponentsEditor } from "../components/template-components-editor"
import {
  buildCreatePayload,
  buildUpdatePayload,
  createEmptyTemplateFormState,
  createTemplateFormStateFromTemplate,
  extractTemplateVariables,
  sanitizeTemplateName,
  validateTemplateFormState,
  type MetaTemplateFormState,
} from "../components/template-form.utils"
import { metaTemplatesService } from "../services/meta-templates.service"
import type {
  MetaParameterFormat,
  MetaTemplate,
  TemplateContextVariable,
} from "../types"

interface EditorLocationState {
  contextVariables?: TemplateContextVariable[]
  previewData?: Record<string, string>
  previewMediaUrl?: string | null
  defaultName?: string
  returnTo?: string
  contextLabel?: string
  moduleKey?: string
}

interface ModuleTemplatePreset {
  key: string
  label: string
  contextLabel: string
  variables: TemplateContextVariable[]
  previewData: Record<string, string>
}

const TEMPLATE_MODULE_PRESETS: ModuleTemplatePreset[] = [
  {
    key: "general",
    label: "General (sin módulo específico)",
    contextLabel: "",
    variables: [],
    previewData: {},
  },
  {
    key: "donations",
    label: "Donaciones y Ofrendas (Bold / Bre-B)",
    contextLabel: "Donaciones y Ofrendas",
    variables: [
      { name: "first_name", label: "Primer nombre", sample: "Anderson", positionalIndex: 1 },
      { name: "deposit_type", label: "Tipo de aporte", sample: "Ofrenda", positionalIndex: 2 },
      { name: "amount", label: "Valor del aporte", sample: "$ 50.000", positionalIndex: 3 },
      { name: "payment_method", label: "Método de pago", sample: "QR Bre-B", positionalIndex: 4 },
      { name: "reference", label: "Referencia", sample: "DON-2026-001", positionalIndex: 5 },
      { name: "date_time", label: "Fecha y hora (Colombia)", sample: "22 dic 2026, 1:15 p. m." },
      { name: "total_charged", label: "Total pagado", sample: "$ 51.490" },
      { name: "transaction_id", label: "ID transacción Bold", sample: "TXN987654321" },
      { name: "donor_name", label: "Nombre completo", sample: "Anderson Mendez" },
      { name: "status", label: "Estado", sample: "Aprobado" },
    ],
    previewData: {
      first_name: "Anderson",
      donor_name: "Anderson Mendez",
      deposit_type: "Ofrenda",
      amount: "$ 50.000",
      total_charged: "$ 51.490",
      payment_method: "QR Bre-B",
      reference: "DON-2026-001",
      transaction_id: "TXN987654321",
      date_time: "22 dic 2026, 1:15 p. m.",
      status: "Aprobado",
    },
  },
  {
    key: "calendar",
    label: "Calendario y Reuniones",
    contextLabel: "Calendario y Reuniones",
    variables: [
      { name: "user_name", label: "Nombre del miembro", sample: "Anderson", positionalIndex: 1 },
      { name: "event_title", label: "Nombre de la reunión", sample: "Culto de Oración", positionalIndex: 2 },
      { name: "date_time", label: "Fecha y hora", sample: "Miércoles 7:00 p. m.", positionalIndex: 3 },
      { name: "venue", label: "Lugar / Sede", sample: "Templo Principal", positionalIndex: 4 },
    ],
    previewData: {
      user_name: "Anderson",
      event_title: "Culto de Oración",
      date_time: "Miércoles 7:00 p. m.",
      venue: "Templo Principal",
    },
  },
  {
    key: "special_services",
    label: "Cultos Especiales",
    contextLabel: "Cultos Especiales",
    variables: [
      { name: "user_name", label: "Nombre del miembro", sample: "Anderson", positionalIndex: 1 },
      { name: "service_name", label: "Culto especial", sample: "Santa Cena", positionalIndex: 2 },
      { name: "date_time", label: "Fecha y hora", sample: "Domingo 9:00 a. m.", positionalIndex: 3 },
      { name: "venue", label: "Lugar / Sede", sample: "Templo Principal", positionalIndex: 4 },
    ],
    previewData: {
      user_name: "Anderson",
      service_name: "Santa Cena",
      date_time: "Domingo 9:00 a. m.",
      venue: "Templo Principal",
    },
  },
  {
    key: "volunteers",
    label: "Voluntariado y Turnos de Aseo",
    contextLabel: "Voluntariado",
    variables: [
      { name: "user_name", label: "Nombre del voluntario", sample: "Anderson", positionalIndex: 1 },
      { name: "task_name", label: "Tarea / Turno", sample: "Aseo del templo", positionalIndex: 2 },
      { name: "date", label: "Fecha del turno", sample: "Sábado 26 dic", positionalIndex: 3 },
      { name: "time", label: "Hora", sample: "8:00 a. m.", positionalIndex: 4 },
    ],
    previewData: {
      user_name: "Anderson",
      task_name: "Aseo del templo",
      date: "Sábado 26 dic",
      time: "8:00 a. m.",
    },
  },
]

const CATEGORIES = [
  { value: "UTILITY", label: "Utilidad (recordatorios y avisos)" },
  { value: "MARKETING", label: "Marketing (invitaciones y difusión)" },
  { value: "AUTHENTICATION", label: "Autenticación (códigos)" },
]

const HEADER_FORMAT_LABELS: Record<string, string> = {
  TEXT: "Texto",
  IMAGE: "Imagen",
  VIDEO: "Video",
  DOCUMENT: "Documento",
}

const BUTTON_TYPE_LABELS: Record<string, string> = {
  QUICK_REPLY: "Respuesta rápida",
  URL: "Abrir enlace",
  PHONE_NUMBER: "Llamar",
  COPY_CODE: "Copiar código",
}

function renderLivePreviewText(
  text: string | undefined,
  positionalExamples: string[],
  namedExamples: Array<{ param_name: string; example: string }>,
  previewData?: Record<string, string>
): string {
  if (!text) return ""
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (full, rawToken) => {
    const token = String(rawToken).trim()
    if (previewData?.[token]?.trim()) {
      return previewData[token].trim()
    }
    if (/^\d+$/.test(token)) {
      const idx = Number(token)
      const sample = positionalExamples[idx - 1]?.trim()
      return sample || full
    }
    const named = namedExamples.find((p) => p.param_name === token)?.example?.trim()
    return named || full
  })
}

export function MetaTemplateEditorPage() {
  useLayoutHeader({ showSearch: false })

  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const location = useLocation()
  const routeState = (location.state ?? {}) as EditorLocationState

  const initialModuleKey = useMemo(() => {
    const fromQuery = (searchParams.get("module") || routeState.moduleKey || "").trim().toLowerCase()
    if (fromQuery && TEMPLATE_MODULE_PRESETS.some((m) => m.key === fromQuery)) {
      return fromQuery
    }
    return "general"
  }, [searchParams, routeState.moduleKey])

  const [selectedModuleKey, setSelectedModuleKey] = useState<string>(initialModuleKey)

  const activeModulePreset = useMemo(
    () => TEMPLATE_MODULE_PRESETS.find((m) => m.key === selectedModuleKey) ?? TEMPLATE_MODULE_PRESETS[0],
    [selectedModuleKey]
  )

  const effectiveContextVariables = useMemo<TemplateContextVariable[] | undefined>(() => {
    if (selectedModuleKey !== "general") {
      return activeModulePreset.variables
    }
    return routeState.contextVariables && routeState.contextVariables.length > 0
      ? routeState.contextVariables
      : undefined
  }, [selectedModuleKey, activeModulePreset, routeState.contextVariables])

  const effectiveContextLabel =
    routeState.contextLabel || activeModulePreset.contextLabel || undefined

  const [existingTemplate, setExistingTemplate] = useState<MetaTemplate | null>(null)
  const [loadingTemplate, setLoadingTemplate] = useState(isEdit)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [form, setForm] = useState<MetaTemplateFormState>(() => ({
    ...createEmptyTemplateFormState(),
    ...(routeState.defaultName
      ? { name: sanitizeTemplateName(routeState.defaultName) }
      : {}),
  }))
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [localMediaPreviewUrl, setLocalMediaPreviewUrl] = useState<string | null>(null)
  const [previewImgFailed, setPreviewImgFailed] = useState(false)
  const [positionalMapping, setPositionalMapping] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    const sourceVars =
      initialModuleKey !== "general"
        ? (TEMPLATE_MODULE_PRESETS.find((m) => m.key === initialModuleKey)?.variables ?? [])
        : (routeState.contextVariables ?? [])
    for (const v of sourceVars) {
      if (v.positionalIndex) {
        initial[String(v.positionalIndex)] = v.name
      }
    }
    return initial
  })

  const handleModuleChange = (nextKey: string) => {
    setSelectedModuleKey(nextKey)
    const preset = TEMPLATE_MODULE_PRESETS.find((m) => m.key === nextKey)
    if (preset && preset.variables.length > 0) {
      const nextMap: Record<string, string> = {}
      for (const v of preset.variables) {
        if (v.positionalIndex) {
          nextMap[String(v.positionalIndex)] = v.name
        }
      }
      setPositionalMapping(nextMap)
    }
  }

  useEffect(() => {
    if (!id) {
      setLoadingTemplate(false)
      return
    }

    let active = true
    const load = async () => {
      try {
        setLoadingTemplate(true)
        setLoadError(null)
        const tpl = await metaTemplatesService.getTemplateById(id)
        if (!active) return
        setExistingTemplate(tpl)
        setForm(createTemplateFormStateFromTemplate(tpl))
        if (tpl.variable_mapping && Object.keys(tpl.variable_mapping).length > 0) {
          setPositionalMapping(tpl.variable_mapping)
        }
      } catch (err: any) {
        if (!active) return
        setLoadError(
          err?.response?.data?.message ||
            err?.message ||
            "No se pudo cargar la plantilla desde Meta"
        )
      } finally {
        if (active) setLoadingTemplate(false)
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [id])

  const validationError = useMemo(
    () => validateTemplateFormState(form, isEdit),
    [form, isEdit]
  )

  const goBack = () => {
    if (routeState.returnTo) {
      navigate(routeState.returnTo)
    } else {
      navigate("/admin/sara/meta-templates")
    }
  }

  const handleSave = async () => {
    setServerError(null)
    const errMsg = validateTemplateFormState(form, isEdit)
    if (errMsg) {
      toast.error(errMsg)
      return
    }

    try {
      setSubmitting(true)
      const bodyText = form.components.find((c) => c.type === "BODY")?.text
      const usedPositionalSlots = extractTemplateVariables(bodyText).positional
      let variableMappingPayload: Record<string, string> | undefined
      if (form.parameterFormat === "POSITIONAL" && usedPositionalSlots.length > 0) {
        const filtered: Record<string, string> = {}
        for (const slot of usedPositionalSlots) {
          const mapped = positionalMapping[String(slot)]
          if (mapped) {
            filtered[String(slot)] = mapped
          }
        }
        if (Object.keys(filtered).length > 0) {
          variableMappingPayload = filtered
        }
      }

      if (isEdit && id) {
        await metaTemplatesService.updateTemplate(id, {
          ...buildUpdatePayload(form),
          ...(variableMappingPayload ? { variable_mapping: variableMappingPayload } : {}),
        })
        toast.success("Plantilla actualizada y enviada a revisión en Meta")
      } else {
        await metaTemplatesService.createTemplate({
          ...buildCreatePayload(form),
          ...(variableMappingPayload ? { variable_mapping: variableMappingPayload } : {}),
        })
        toast.success("Plantilla enviada a Meta para aprobación")
      }
      goBack()
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Error al guardar la plantilla en Meta"
      setServerError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const headerComp = form.components.find((c) => c.type === "HEADER")
  const bodyComp = form.components.find((c) => c.type === "BODY")
  const footerComp = form.components.find((c) => c.type === "FOOTER")
  const buttonsComp = form.components.find((c) => c.type === "BUTTONS")
  const isMediaHeader = Boolean(
    headerComp && ["IMAGE", "VIDEO", "DOCUMENT"].includes(headerComp.format || "")
  )

  const metaHandleUrl =
    headerComp?.format === "IMAGE" &&
    typeof headerComp.example?.header_handle?.[0] === "string" &&
    /^https?:\/\//i.test(headerComp.example.header_handle[0])
      ? headerComp.example.header_handle[0]
      : null

  const resolvedPreviewImageUrl =
    headerComp?.format === "IMAGE"
      ? (localMediaPreviewUrl || routeState.previewMediaUrl || metaHandleUrl)
      : null

  useEffect(() => {
    setPreviewImgFailed(false)
  }, [resolvedPreviewImageUrl])

  const effectivePreviewData = useMemo(() => {
    const base =
      selectedModuleKey !== "general"
        ? { ...activeModulePreset.previewData, ...(routeState.previewData ?? {}) }
        : routeState.previewData
    if (!base || Object.keys(base).length === 0) return undefined
    if (form.parameterFormat !== "POSITIONAL") return base
    const merged: Record<string, string> = { ...base }
    for (const [slot, varName] of Object.entries(positionalMapping)) {
      if (base[varName]) {
        merged[slot] = base[varName]
      }
    }
    return merged
  }, [selectedModuleKey, activeModulePreset.previewData, routeState.previewData, form.parameterFormat, positionalMapping])

  const previewHeaderText =
    headerComp?.format === "TEXT"
      ? renderLivePreviewText(
          headerComp.text,
          headerComp.example?.header_text ?? [],
          headerComp.example?.header_text_named_params ?? [],
          effectivePreviewData
        )
      : null

  const previewBodyText = renderLivePreviewText(
    bodyComp?.text,
    bodyComp?.example?.body_text?.[0] ?? [],
    bodyComp?.example?.body_text_named_params ?? [],
    effectivePreviewData
  )

  if (loadingTemplate) {
    return (
      <div className="flex items-center justify-center min-h-[420px] gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        Cargando plantilla desde Meta...
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Button variant="ghost" onClick={goBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver
        </Button>
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Encabezado fijo de la vista completa */}
      <div className="sticky -top-4 lg:-top-6 z-20 -mx-4 lg:-mx-6 -mt-4 lg:-mt-6 px-4 lg:px-6 py-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" onClick={goBack} title="Volver">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {isEdit ? "Editar plantilla de WhatsApp" : "Nueva plantilla de WhatsApp"}
              </h1>
              {effectiveContextLabel ? (
                <Badge variant="secondary" className="text-xs">
                  {effectiveContextLabel}
                </Badge>
              ) : null}
              {isEdit ? (
                <Badge variant="outline" className="text-xs font-normal">
                  {form.parameterFormat === "NAMED"
                    ? "Variables con nombre"
                    : "Variables numéricas"}
                </Badge>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {isEdit
                ? "Actualiza el contenido o categoría de la plantilla. Meta no permite cambiar el nombre ni el idioma."
                : "Diseña el mensaje arrastrando las variables disponibles y verifica cómo se verá en WhatsApp."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" onClick={goBack} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={submitting || Boolean(validationError)}>
            {submitting ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Guardar
          </Button>
        </div>
      </div>

      {/* Layout principal de 2 columnas: Editor (8) + Vista Previa WhatsApp sticky (4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-5">
          {isEdit && existingTemplate?.status === "APPROVED" ? (
            <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                Esta plantilla ya está <strong>Aprobada</strong> en Meta. Si la modificas volverá a estado{" "}
                <strong>En revisión</strong> (límite de Meta: 1 edición cada 24h) y afectará a otras actividades que la usen.
              </AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Configuración general</CardTitle>
              <CardDescription>
                Define el nombre, idioma, categoría y el formato de variables de la plantilla.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="space-y-1.5 md:col-span-5">
                  <Label>Nombre</Label>
                  <Input
                    value={form.name}
                    disabled={isEdit}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, name: event.target.value }))
                    }
                    onBlur={() => {
                      if (!isEdit) {
                        setForm((current) => ({
                          ...current,
                          name: sanitizeTemplateName(current.name),
                        }))
                      }
                    }}
                    placeholder="ej. recordatorio_evento"
                    className={`font-mono text-sm ${isEdit ? "bg-muted" : ""}`}
                  />
                  {!isEdit ? (
                    <p className="text-[11px] text-muted-foreground">
                      Solo minúsculas, números y guiones bajos (se formatea automáticamente).
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label>Idioma</Label>
                  <Input
                    value={form.language}
                    disabled={isEdit}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, language: event.target.value }))
                    }
                    placeholder="es_CO"
                    className={isEdit ? "bg-muted" : ""}
                  />
                </div>

                <div className="space-y-1.5 md:col-span-5">
                  <Label>Categoría</Label>
                  <Select
                    value={form.category}
                    onValueChange={(value) =>
                      setForm((current) => ({ ...current, category: value }))
                    }
                  >
                    <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
                      <SelectValue placeholder="Selecciona categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {!isEdit ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex flex-col justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2.5">
                    <div className="space-y-0.5">
                      <Label className="text-xs font-medium">Módulo asignado (variables disponibles)</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Elige el módulo para ver y arrastrar sus variables al mensaje.
                      </p>
                    </div>
                    <Select value={selectedModuleKey} onValueChange={handleModuleChange}>
                      <SelectTrigger className="w-full h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TEMPLATE_MODULE_PRESETS.map((preset) => (
                          <SelectItem key={preset.key} value={preset.key}>
                            {preset.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2.5">
                    <div className="space-y-0.5">
                      <Label className="text-xs font-medium">Formato de variables personalizables</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Elige entre variables con nombre (ej. {`{{first_name}}`}) o numéricas (ej. {`{{1}}`}).
                      </p>
                    </div>
                    <Select
                      value={form.parameterFormat}
                      onValueChange={(value: MetaParameterFormat) =>
                        setForm((current) => ({ ...current, parameterFormat: value }))
                      }
                    >
                      <SelectTrigger className="w-full h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NAMED">Con nombre ({`{{first_name}}`})</SelectItem>
                        <SelectItem value="POSITIONAL">Posicional ({`{{1}}, {{2}}`})</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <TemplateComponentsEditor
            value={form.components}
            parameterFormat={form.parameterFormat}
            contextVariables={effectiveContextVariables}
            previewData={effectivePreviewData}
            positionalMapping={positionalMapping}
            onPositionalMappingChange={setPositionalMapping}
            hideInlinePreview
            onLocalMediaPreviewChange={setLocalMediaPreviewUrl}
            onChange={(components) => setForm((current) => ({ ...current, components }))}
          />
        </div>

        {/* Columna derecha fija: Vista Previa tipo WhatsApp */}
        <div className="xl:col-span-4 xl:sticky xl:top-24 space-y-4">
          <Card className="overflow-hidden">
            <CardHeader className="bg-emerald-700 text-white py-3 px-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                  <MessageSquareText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-sm font-semibold text-white truncate">
                    SIGA IVEAD · WhatsApp
                  </CardTitle>
                  <p className="text-[11px] text-emerald-100 flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    Vista previa en tiempo real
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 bg-[#efeae2] dark:bg-muted/40 min-h-[260px]">
              {previewBodyText || previewHeaderText || isMediaHeader ? (
                <div className="rounded-xl rounded-tl-none border bg-background p-3.5 shadow-sm space-y-2 text-sm">
                  {isMediaHeader ? (
                    resolvedPreviewImageUrl && !previewImgFailed ? (
                      <img
                        src={resolvedPreviewImageUrl}
                        alt="Vista previa del encabezado"
                        onError={() => setPreviewImgFailed(true)}
                        className="w-full max-h-52 rounded-lg object-cover border"
                      />
                    ) : (
                      <div className="rounded-md bg-muted px-3 py-8 text-center text-xs text-muted-foreground">
                        [{HEADER_FORMAT_LABELS[headerComp?.format || ""] ?? headerComp?.format} adjunto]
                      </div>
                    )
                  ) : null}
                  {previewHeaderText ? (
                    <p className="font-semibold text-foreground">{previewHeaderText}</p>
                  ) : null}
                  <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">
                    {previewBodyText || (
                      <span className="italic text-muted-foreground">
                        Escribe el cuerpo del mensaje...
                      </span>
                    )}
                  </p>
                  {footerComp?.text ? (
                    <p className="text-xs text-muted-foreground">{footerComp.text}</p>
                  ) : null}
                  <div className="flex justify-end text-[10px] text-muted-foreground pt-0.5">
                    12:30 p. m. ✓✓
                  </div>
                  {buttonsComp?.buttons?.length ? (
                    <div className="pt-2 border-t flex flex-col gap-1.5">
                      {buttonsComp.buttons.map((b, i) => (
                        <div
                          key={i}
                          className="rounded-md border py-1.5 px-2 text-center text-xs font-medium text-primary bg-muted/20"
                        >
                          {b.text || BUTTON_TYPE_LABELS[b.type] || b.type}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-12 text-xs text-muted-foreground">
                  <MessageSquareText className="h-8 w-8 mb-2 opacity-40" />
                  Empieza a redactar o arrastra variables para ver aquí cómo llegará el mensaje en WhatsApp.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Estado de validación y errores del servidor */}
          <Card>
            <CardContent className="pt-4 space-y-3">
              {validationError ? (
                <p className="text-xs text-destructive font-medium">{validationError}</p>
              ) : (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Plantilla válida y lista para enviar a Meta
                </p>
              )}

              {serverError ? (
                <Alert variant="destructive">
                  <AlertDescription className="text-xs">{serverError}</AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
