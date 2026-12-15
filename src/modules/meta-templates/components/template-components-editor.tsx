import { useEffect, useRef, useState, type DragEvent } from "react"
import { CheckCircle2, Eye, GripVertical, Loader2, Plus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { Switch } from "@/shared/components/ui/switch"
import { Textarea } from "@/shared/components/ui/textarea"
import { cn } from "@/shared/lib/utils"
import { metaTemplatesService } from "../services/meta-templates.service"
import { extractTemplateVariables } from "./template-form.utils"
import type {
  MetaParameterFormat,
  MetaTemplateButtonInput,
  MetaTemplateButtonType,
  MetaTemplateComponentInput,
  MetaTemplateHeaderFormat,
  TemplateContextVariable,
} from "../types"

interface TemplateComponentsEditorProps {
  value: MetaTemplateComponentInput[]
  parameterFormat: MetaParameterFormat
  onChange: (components: MetaTemplateComponentInput[]) => void
  contextVariables?: TemplateContextVariable[]
  previewData?: Record<string, string>
  positionalMapping?: Record<string, string>
  onPositionalMappingChange?: (next: Record<string, string>) => void
  hideInlinePreview?: boolean
  onLocalMediaPreviewChange?: (previewUrl: string | null) => void
}

const HEADER_FORMATS: Array<{ value: MetaTemplateHeaderFormat; label: string }> = [
  { value: "TEXT", label: "Texto" },
  { value: "IMAGE", label: "Imagen" },
  { value: "VIDEO", label: "Video" },
  { value: "DOCUMENT", label: "Documento (PDF)" },
]

const BUTTON_TYPES: Array<{ value: MetaTemplateButtonType; label: string }> = [
  { value: "QUICK_REPLY", label: "Respuesta rápida" },
  { value: "URL", label: "Abrir enlace (URL)" },
  { value: "PHONE_NUMBER", label: "Llamar por teléfono" },
  { value: "COPY_CODE", label: "Copiar código" },
]

const BUTTON_TYPE_LABELS: Record<string, string> = {
  QUICK_REPLY: "Respuesta rápida",
  URL: "Abrir enlace",
  PHONE_NUMBER: "Llamar",
  COPY_CODE: "Copiar código",
}

const HEADER_FORMAT_LABELS: Record<string, string> = {
  TEXT: "Texto",
  IMAGE: "Imagen",
  VIDEO: "Video",
  DOCUMENT: "Documento",
}

const MEDIA_ACCEPT_BY_FORMAT: Record<string, string> = {
  IMAGE: "image/jpeg,image/png",
  VIDEO: "video/mp4",
  DOCUMENT: "application/pdf",
}

function upsertComponent(
  components: MetaTemplateComponentInput[],
  component: MetaTemplateComponentInput
): MetaTemplateComponentInput[] {
  const index = components.findIndex((item) => item.type === component.type)
  if (index === -1) return [...components, component]
  const copy = [...components]
  copy[index] = component
  return copy
}

function removeComponent(
  components: MetaTemplateComponentInput[],
  type: MetaTemplateComponentInput["type"]
) {
  return components.filter((item) => item.type !== type)
}

function renderPreviewText(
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

export function TemplateComponentsEditor({
  value,
  parameterFormat,
  onChange,
  contextVariables,
  previewData,
  positionalMapping,
  onPositionalMappingChange,
  hideInlinePreview = false,
  onLocalMediaPreviewChange,
}: TemplateComponentsEditorProps) {
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const headerInputRef = useRef<HTMLInputElement | null>(null)
  const footerInputRef = useRef<HTMLInputElement | null>(null)
  const mediaFileInputRef = useRef<HTMLInputElement | null>(null)
  const [customVarName, setCustomVarName] = useState("")
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  const [isDraggingOverBody, setIsDraggingOverBody] = useState(false)
  const [isDraggingOverHeader, setIsDraggingOverHeader] = useState(false)

  const hasContextVariables = Boolean(contextVariables && contextVariables.length > 0)
  const activeVariables = hasContextVariables ? contextVariables! : []

  const body = value.find((item) => item.type === "BODY")
  const header = value.find((item) => item.type === "HEADER")
  const footer = value.find((item) => item.type === "FOOTER")
  const buttons = value.find((item) => item.type === "BUTTONS")

  const [selectedHeaderFormat, setSelectedHeaderFormat] = useState<MetaTemplateHeaderFormat>(
    header?.format ?? "TEXT"
  )

  useEffect(() => {
    if (header?.format) {
      setSelectedHeaderFormat(header.format)
    }
  }, [header?.format])

  const effectiveHeaderFormat: MetaTemplateHeaderFormat = header?.format ?? selectedHeaderFormat
  const isMediaHeader = ["IMAGE", "VIDEO", "DOCUMENT"].includes(effectiveHeaderFormat)

  const headerEnabled = Boolean(
    header &&
      (header.format === "TEXT"
        ? Boolean(header.text?.trim())
        : Boolean(header.example?.header_handle?.[0]?.trim()))
  )
  const footerEnabled = Boolean(footer?.text?.trim())
  const buttonsEnabled = Boolean(buttons)

  const headerVars = extractTemplateVariables(header?.text)
  const bodyVars = extractTemplateVariables(body?.text)

  // Preserva SIEMPRE body.example al editar el texto del BODY
  const setBodyText = (text: string) => {
    onChange(
      upsertComponent(value, {
        ...(body ?? { type: "BODY" }),
        type: "BODY",
        text,
      })
    )
  }

  const setHeader = (nextHeader: MetaTemplateComponentInput) => {
    onChange(upsertComponent(value, nextHeader))
  }

  const setFooter = (nextFooter: MetaTemplateComponentInput) => {
    onChange(upsertComponent(value, nextFooter))
  }

  const setButtons = (nextButtons: MetaTemplateButtonInput[]) => {
    onChange(
      upsertComponent(value, {
        type: "BUTTONS",
        buttons: nextButtons,
      })
    )
  }

  const insertBodyVariable = (
    token: string,
    defaultSample?: string,
    insertPos?: number,
    mappedVarName?: string
  ) => {
    const currentText = body?.text ?? ""
    const textarea = bodyTextareaRef.current
    let nextText = currentText

    if (typeof insertPos === "number" && insertPos >= 0 && insertPos <= currentText.length) {
      nextText = `${currentText.slice(0, insertPos)}{{${token}}}${currentText.slice(insertPos)}`
    } else if (textarea && typeof textarea.selectionStart === "number") {
      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      nextText = `${currentText.slice(0, start)}{{${token}}}${currentText.slice(end)}`
    } else {
      const spacer = currentText && !currentText.endsWith(" ") ? " " : ""
      nextText = `${currentText}${spacer}{{${token}}}`
    }

    const currentBody: MetaTemplateComponentInput = {
      ...(body ?? { type: "BODY" }),
      type: "BODY",
      text: nextText,
    }

    if (defaultSample) {
      if (/^\d+$/.test(token)) {
        const idx = Number(token)
        const firstRow = [...(currentBody.example?.body_text?.[0] ?? [])]
        if (!firstRow[idx - 1]?.trim() || mappedVarName) {
          firstRow[idx - 1] = defaultSample
          currentBody.example = {
            ...(currentBody.example ?? {}),
            body_text: [firstRow],
          }
        }
      } else {
        const existingNamed = [...(currentBody.example?.body_text_named_params ?? [])]
        if (!existingNamed.some((p) => p.param_name === token)) {
          existingNamed.push({ param_name: token, example: defaultSample })
          currentBody.example = {
            ...(currentBody.example ?? {}),
            body_text_named_params: existingNamed,
          }
        }
      }
    }

    if (
      parameterFormat === "POSITIONAL" &&
      /^\d+$/.test(token) &&
      mappedVarName &&
      onPositionalMappingChange
    ) {
      onPositionalMappingChange({
        ...(positionalMapping ?? {}),
        [token]: mappedVarName,
      })
    }

    onChange(upsertComponent(value, currentBody))
  }

  const getNextAvailablePositionalSlot = (): number => {
    const used = new Set(bodyVars.positional)
    let candidate = 1
    while (used.has(candidate)) {
      candidate += 1
    }
    return candidate
  }

  const resolvePositionalTokenForVar = (varName: string): { token: string; isAssigned: boolean } => {
    const usedSet = new Set(bodyVars.positional)
    // Si esta variable ya está asignada a un número presente en el texto, reutilizar ese número
    if (positionalMapping) {
      for (const [slot, mapped] of Object.entries(positionalMapping)) {
        if (mapped === varName && usedSet.has(Number(slot))) {
          return { token: slot, isAssigned: true }
        }
      }
    }
    // Si no está usada todavía, asignarle el siguiente número secuencial libre (sin saltos)
    return { token: String(getNextAvailablePositionalSlot()), isAssigned: false }
  }

  const handleVariableDragStart = (
    event: DragEvent<HTMLElement>,
    token: string,
    sample?: string,
    varName?: string
  ) => {
    event.dataTransfer.setData("text/plain", `{{${token}}}`)
    event.dataTransfer.setData(
      "application/x-siga-template-var",
      JSON.stringify({ token, sample: sample ?? "", varName: varName ?? "" })
    )
    event.dataTransfer.effectAllowed = "copy"
  }

  const handleBodyDrop = (event: DragEvent<HTMLTextAreaElement>) => {
    const customData = event.dataTransfer.getData("application/x-siga-template-var")
    if (!customData) return
    event.preventDefault()
    setIsDraggingOverBody(false)
    try {
      const parsed = JSON.parse(customData) as {
        token?: string
        sample?: string
        varName?: string
      }
      if (!parsed.token) return
      const textarea = bodyTextareaRef.current
      const pos =
        textarea && typeof textarea.selectionStart === "number"
          ? textarea.selectionStart
          : undefined
      insertBodyVariable(parsed.token, parsed.sample || undefined, pos, parsed.varName || undefined)
      requestAnimationFrame(() => textarea?.focus())
    } catch {
      // Ignorar payload inválido
    }
  }

  const handleHeaderDrop = (event: DragEvent<HTMLInputElement>) => {
    const customData = event.dataTransfer.getData("application/x-siga-template-var")
    if (!customData || isMediaHeader) return
    event.preventDefault()
    setIsDraggingOverHeader(false)
    try {
      const parsed = JSON.parse(customData) as { token?: string; sample?: string }
      if (!parsed.token) return
      const currentText = header?.text ?? ""
      const input = headerInputRef.current
      const start =
        input && typeof input.selectionStart === "number"
          ? input.selectionStart
          : currentText.length
      const end =
        input && typeof input.selectionEnd === "number" ? input.selectionEnd : start
      const nextText = `${currentText.slice(0, start)}{{${parsed.token}}}${currentText.slice(end)}`
      const nextHeader: MetaTemplateComponentInput = {
        ...(header ?? { type: "HEADER", format: "TEXT" }),
        type: "HEADER",
        format: "TEXT",
        text: nextText,
      }
      if (parsed.sample) {
        if (/^\d+$/.test(parsed.token)) {
          nextHeader.example = {
            ...(nextHeader.example ?? {}),
            header_text: [parsed.sample],
          }
        } else {
          nextHeader.example = {
            ...(nextHeader.example ?? {}),
            header_text_named_params: [{ param_name: parsed.token, example: parsed.sample }],
          }
        }
      }
      setHeader(nextHeader)
    } catch {
      // Ignorar payload inválido
    }
  }

  const handleInsertCustomNamedBody = () => {
    const clean = customVarName
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^[^a-z]+/, "")
    if (!clean) {
      toast.error("El nombre de variable debe iniciar con una letra (ej: fecha_evento)")
      return
    }
    insertBodyVariable(clean)
    setCustomVarName("")
  }

  const setHeaderPositionalExample = (variableIndex: number, variableValue: string) => {
    const currentHeader = header ?? { type: "HEADER", format: "TEXT", text: "" }
    const examples = [...(currentHeader.example?.header_text ?? [])]
    examples[variableIndex - 1] = variableValue
    setHeader({
      ...currentHeader,
      type: "HEADER",
      example: {
        ...(currentHeader.example ?? {}),
        header_text: examples,
      },
    })
  }

  const setHeaderNamedExample = (paramName: string, exampleValue: string) => {
    const currentHeader = header ?? { type: "HEADER", format: "TEXT", text: "" }
    const existing = [...(currentHeader.example?.header_text_named_params ?? [])]
    const idx = existing.findIndex((p) => p.param_name === paramName)
    if (idx === -1) existing.push({ param_name: paramName, example: exampleValue })
    else existing[idx] = { param_name: paramName, example: exampleValue }
    setHeader({
      ...currentHeader,
      type: "HEADER",
      example: {
        ...(currentHeader.example ?? {}),
        header_text_named_params: existing,
      },
    })
  }

  const setBodyPositionalExample = (variableIndex: number, variableValue: string) => {
    const currentBody = body ?? { type: "BODY", text: "" }
    const firstRow = [...(currentBody.example?.body_text?.[0] ?? [])]
    firstRow[variableIndex - 1] = variableValue
    onChange(
      upsertComponent(value, {
        ...currentBody,
        type: "BODY",
        example: {
          ...(currentBody.example ?? {}),
          body_text: [firstRow],
        },
      })
    )
  }

  const setBodyNamedExample = (paramName: string, exampleValue: string) => {
    const currentBody = body ?? { type: "BODY", text: "" }
    const existing = [...(currentBody.example?.body_text_named_params ?? [])]
    const idx = existing.findIndex((p) => p.param_name === paramName)
    if (idx === -1) existing.push({ param_name: paramName, example: exampleValue })
    else existing[idx] = { param_name: paramName, example: exampleValue }
    onChange(
      upsertComponent(value, {
        ...currentBody,
        type: "BODY",
        example: {
          ...(currentBody.example ?? {}),
          body_text_named_params: existing,
        },
      })
    )
  }

  const handleUploadHeaderMedia = async (file: File | null) => {
    if (!file || !isMediaHeader) return
    try {
      setUploadingMedia(true)
      const { header_handle } = await metaTemplatesService.uploadTemplateMedia(file)
      setUploadedFileName(file.name)
      if (effectiveHeaderFormat === "IMAGE" && onLocalMediaPreviewChange) {
        onLocalMediaPreviewChange(URL.createObjectURL(file))
      }
      setHeader({
        type: "HEADER",
        format: effectiveHeaderFormat,
        text: undefined,
        example: {
          header_handle: [header_handle],
        },
      })
      toast.success("Archivo subido a Meta correctamente")
    } catch (err) {
      console.error("Error subiendo multimedia a Meta:", err)
      toast.error("No se pudo subir el archivo de ejemplo a Meta")
    } finally {
      setUploadingMedia(false)
    }
  }

  const previewHeaderText =
    header?.format === "TEXT"
      ? renderPreviewText(
          header.text,
          header.example?.header_text ?? [],
          header.example?.header_text_named_params ?? [],
          previewData
        )
      : null

  const previewBodyText = renderPreviewText(
    body?.text,
    body?.example?.body_text?.[0] ?? [],
    body?.example?.body_text_named_params ?? [],
    previewData
  )

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="font-semibold">Encabezado (opcional)</Label>
            <p className="text-[11px] text-muted-foreground">
              Se activa automáticamente al escribir texto o subir un archivo. Si queda vacío, no se envía.
            </p>
          </div>
          <Switch
            checked={headerEnabled}
            onCheckedChange={(checked) => {
              if (!checked) {
                setUploadedFileName(null)
                onChange(removeComponent(value, "HEADER"))
                return
              }
              if (isMediaHeader) {
                mediaFileInputRef.current?.click()
              } else {
                headerInputRef.current?.focus()
              }
            }}
          />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label>Formato</Label>
            <Select
              value={effectiveHeaderFormat}
              onValueChange={(newFormat: MetaTemplateHeaderFormat) => {
                setSelectedHeaderFormat(newFormat)
                setUploadedFileName(null)
                onChange(removeComponent(value, "HEADER"))
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona formato" />
              </SelectTrigger>
              <SelectContent>
                {HEADER_FORMATS.map((format) => (
                  <SelectItem key={format.value} value={format.value}>
                    {format.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isMediaHeader ? (
            <div className="space-y-2">
              <Label>
                Archivo de ejemplo ({HEADER_FORMAT_LABELS[effectiveHeaderFormat] ?? effectiveHeaderFormat})
              </Label>
              <div className="flex items-center gap-2">
                <label className="flex-1">
                  <input
                    ref={mediaFileInputRef}
                    type="file"
                    accept={MEDIA_ACCEPT_BY_FORMAT[effectiveHeaderFormat]}
                    className="hidden"
                    disabled={uploadingMedia}
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null
                      void handleUploadHeaderMedia(file)
                      e.target.value = ""
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={uploadingMedia}
                    asChild
                  >
                    <span className="cursor-pointer">
                      {uploadingMedia ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4 mr-2" />
                      )}
                      {uploadingMedia ? "Subiendo a Meta..." : "Subir archivo a Meta"}
                    </span>
                  </Button>
                </label>
              </div>
              {header?.example?.header_handle?.[0] ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {uploadedFileName ? `${uploadedFileName} listo (muestra para Meta)` : "Archivo de muestra listo"}
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Archivo de muestra para aprobación de Meta. Al enviar, se usará automáticamente la imagen del evento/culto o la que adjuntes en la campaña.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Texto del encabezado</Label>
                {headerVars.positional.length + headerVars.named.length === 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => {
                      const token = parameterFormat === "NAMED" ? "user_name" : "1"
                      setHeader({
                        ...(header ?? { type: "HEADER", format: "TEXT" }),
                        type: "HEADER",
                        format: "TEXT",
                        text: `${header?.text ?? ""}{{${token}}}`,
                      })
                    }}
                  >
                    + Variable
                  </Button>
                ) : null}
              </div>
              <Input
                ref={headerInputRef}
                value={header?.format === "TEXT" ? (header.text ?? "") : ""}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes("application/x-siga-template-var")) {
                    e.preventDefault()
                    setIsDraggingOverHeader(true)
                  }
                }}
                onDragLeave={() => setIsDraggingOverHeader(false)}
                onDrop={handleHeaderDrop}
                className={cn(
                  "transition-all",
                  isDraggingOverHeader && "ring-2 ring-primary border-primary bg-primary/5"
                )}
                onChange={(event) => {
                  const nextText = event.target.value
                  if (!nextText) {
                    onChange(removeComponent(value, "HEADER"))
                    return
                  }
                  setHeader({
                    ...(header ?? { type: "HEADER", format: "TEXT" }),
                    type: "HEADER",
                    format: "TEXT",
                    text: nextText,
                  })
                }}
                placeholder={
                  parameterFormat === "NAMED" ? "Ej. ¡Hola {{user_name}}!" : "Ej. ¡Hola {{1}}!"
                }
              />
            </div>
          )}

          {header?.format === "TEXT" && headerVars.positional.length > 0 ? (
            <div className="md:col-span-2 space-y-2">
              <Label className="text-xs text-muted-foreground">
                Ejemplo para variable del encabezado
              </Label>
              <div className="grid md:grid-cols-2 gap-2">
                {headerVars.positional.map((variableIndex) => (
                  <div key={`header-pos-${variableIndex}`} className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono shrink-0">
                      {`{{${variableIndex}}}`}
                    </Badge>
                    <Input
                      value={header?.example?.header_text?.[variableIndex - 1] ?? ""}
                      onChange={(event) =>
                        setHeaderPositionalExample(variableIndex, event.target.value)
                      }
                      placeholder={`Ejemplo para {{${variableIndex}}}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {header?.format === "TEXT" && headerVars.named.length > 0 ? (
            <div className="md:col-span-2 space-y-2">
              <Label className="text-xs text-muted-foreground">
                Ejemplo para variable del encabezado
              </Label>
              <div className="grid md:grid-cols-2 gap-2">
                {headerVars.named.map((paramName) => {
                  const currentVal =
                    header?.example?.header_text_named_params?.find(
                      (p) => p.param_name === paramName
                    )?.example ?? ""
                  return (
                    <div key={`header-named-${paramName}`} className="flex items-center gap-2">
                      <Badge variant="secondary" className="font-mono shrink-0">
                        {`{{${paramName}}}`}
                      </Badge>
                      <Input
                        value={currentVal}
                        onChange={(event) => setHeaderNamedExample(paramName, event.target.value)}
                        placeholder={`Ejemplo para {{${paramName}}}`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* BODY */}
      <div className="space-y-3 rounded-lg border p-4">
        <div>
          <Label className="text-sm font-semibold">Cuerpo del mensaje (obligatorio)</Label>
          <p className="text-[11px] text-muted-foreground">
            {hasContextVariables
              ? "Arrastra una variable disponible al texto o haz clic para insertarla en el cursor."
              : parameterFormat === "NAMED"
                ? "Esta plantilla usa variables con nombre (ej: {{user_name}})."
                : "Esta plantilla usa variables numéricas ({{1}}, {{2}}...)."}
          </p>
        </div>

        {/* Fichas arrastrables: solo cuando la vista viene con contexto de un módulo */}
        {hasContextVariables ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/20 p-2">
            {activeVariables.map((v) => {
              const positionalInfo =
                parameterFormat === "POSITIONAL"
                  ? resolvePositionalTokenForVar(v.name)
                  : null
              const token = positionalInfo ? positionalInfo.token : v.name
              const sample = previewData?.[v.name] || v.sample
              return (
                <button
                  key={`${parameterFormat}-${v.name}`}
                  type="button"
                  draggable
                  onDragStart={(e) => handleVariableDragStart(e, token, sample, v.name)}
                  onClick={() => insertBodyVariable(token, sample, undefined, v.name)}
                  title={
                    parameterFormat === "POSITIONAL"
                      ? `Arrastra o haz clic para insertar ${v.label} como {{${token}}} (${sample})`
                      : `Arrastra o haz clic para insertar {{${token}}} (${sample})`
                  }
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-foreground shadow-xs hover:border-primary hover:text-primary active:cursor-grabbing cursor-grab transition-colors",
                    positionalInfo?.isAssigned && "border-primary/40 bg-primary/5"
                  )}
                >
                  <GripVertical className="h-3 w-3 text-muted-foreground" />
                  <span>{v.label}</span>
                  <code
                    className={cn(
                      "text-[10px] font-mono",
                      positionalInfo?.isAssigned ? "text-primary font-semibold" : "text-muted-foreground"
                    )}
                  >
                    {`{{${token}}}`}
                  </code>
                </button>
              )
            })}
          </div>
        ) : null}

        {parameterFormat === "NAMED" ? (
          <div className="flex items-center gap-2">
            <Input
              value={customVarName}
              onChange={(e) => setCustomVarName(e.target.value)}
              placeholder="Otra variable personalizada (ej: nombre_ministerio)"
              className="h-8 text-xs font-mono"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleInsertCustomNamedBody()
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-8 shrink-0"
              onClick={handleInsertCustomNamedBody}
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Insertar variable
            </Button>
          </div>
        ) : null}

        <Textarea
          ref={bodyTextareaRef}
          value={body?.text ?? ""}
          onChange={(event) => setBodyText(event.target.value)}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes("application/x-siga-template-var")) {
              e.preventDefault()
              setIsDraggingOverBody(true)
            }
          }}
          onDragLeave={() => setIsDraggingOverBody(false)}
          onDrop={handleBodyDrop}
          className={cn(
            "transition-all",
            isDraggingOverBody && "ring-2 ring-primary border-primary bg-primary/5"
          )}
          placeholder={
            parameterFormat === "NAMED"
              ? "Ej: Hola {{user_name}}, te recordamos la actividad {{title}} el {{date_time}} en {{location}}. ¡Te esperamos!"
              : "Ej: Hola {{1}}, te recordamos la actividad {{2}} el {{3}} en {{4}}. ¡Te esperamos!"
          }
          rows={4}
        />

        <p className="text-[11px] text-muted-foreground">
          {hasContextVariables
            ? "Las fichas de arriba insertan las variables exactas que este módulo rellena automáticamente al enviar. No inicies ni termines el mensaje con una variable."
            : "Regla de Meta: no inicies ni termines el mensaje directamente con una variable y completa un ejemplo para cada variable utilizada."}
        </p>

        {bodyVars.positional.length > 0 ? (
          <div className="space-y-2 pt-1">
            <Label className="text-xs font-medium text-muted-foreground">
              {hasContextVariables
                ? "Asignación y ejemplos obligatorios para Meta (variables en el cuerpo)"
                : "Ejemplos obligatorios para Meta (variables en el cuerpo)"}
            </Label>
            <div className="grid md:grid-cols-2 gap-2">
              {bodyVars.positional.map((variableIndex) => {
                const slotKey = String(variableIndex)
                const assignedVar = positionalMapping?.[slotKey] ?? ""
                return (
                  <div key={`body-pos-${variableIndex}`} className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono shrink-0">
                      {`{{${variableIndex}}}`}
                    </Badge>
                    {hasContextVariables && onPositionalMappingChange ? (
                      <Select
                        value={assignedVar || undefined}
                        onValueChange={(newVarName) => {
                          onPositionalMappingChange({
                            ...(positionalMapping ?? {}),
                            [slotKey]: newVarName,
                          })
                          const matchedVar = activeVariables.find((v) => v.name === newVarName)
                          const nextSample = previewData?.[newVarName] || matchedVar?.sample
                          if (nextSample) {
                            setBodyPositionalExample(variableIndex, nextSample)
                          }
                        }}
                      >
                        <SelectTrigger className="w-[150px] shrink-0 h-9 text-xs">
                          <SelectValue placeholder="Dato..." />
                        </SelectTrigger>
                        <SelectContent>
                          {activeVariables.map((v) => (
                            <SelectItem key={`slot-${variableIndex}-${v.name}`} value={v.name}>
                              {v.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : null}
                    <Input
                      value={body?.example?.body_text?.[0]?.[variableIndex - 1] ?? ""}
                      onChange={(event) => setBodyPositionalExample(variableIndex, event.target.value)}
                      placeholder={`Ejemplo para {{${variableIndex}}}`}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}

        {bodyVars.named.length > 0 ? (
          <div className="space-y-2 pt-1">
            <Label className="text-xs font-medium text-muted-foreground">
              Ejemplos obligatorios para Meta (variables en el cuerpo)
            </Label>
            <div className="grid md:grid-cols-2 gap-2">
              {bodyVars.named.map((paramName) => {
                const currentVal =
                  body?.example?.body_text_named_params?.find((p) => p.param_name === paramName)
                    ?.example ?? ""
                return (
                  <div key={`body-named-${paramName}`} className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono shrink-0">
                      {`{{${paramName}}}`}
                    </Badge>
                    <Input
                      value={currentVal}
                      onChange={(event) => setBodyNamedExample(paramName, event.target.value)}
                      placeholder={`Ejemplo para {{${paramName}}}`}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* FOOTER */}
      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="font-semibold">Pie de página (opcional)</Label>
            <p className="text-[11px] text-muted-foreground">
              Se activa automáticamente al escribir. Si queda vacío, no se envía.
            </p>
          </div>
          <Switch
            checked={footerEnabled}
            onCheckedChange={(checked) => {
              if (!checked) {
                onChange(removeComponent(value, "FOOTER"))
                return
              }
              footerInputRef.current?.focus()
            }}
          />
        </div>
        <Input
          ref={footerInputRef}
          value={footer?.text ?? ""}
          onChange={(event) => {
            const nextText = event.target.value
            if (!nextText) {
              onChange(removeComponent(value, "FOOTER"))
              return
            }
            setFooter({
              type: "FOOTER",
              text: nextText,
            })
          }}
          placeholder="Ej: Iglesia Vida En Abundancia"
        />
      </div>

      {/* BUTTONS */}
      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <Label className="font-semibold">Botones (opcional)</Label>
          <Switch
            checked={buttonsEnabled}
            onCheckedChange={(checked) => {
              if (!checked) {
                onChange(removeComponent(value, "BUTTONS"))
                return
              }
              setButtons([
                {
                  type: "QUICK_REPLY",
                  text: "",
                },
              ])
            }}
          />
        </div>

        {buttonsEnabled ? (
          <div className="space-y-3">
            {(buttons?.buttons ?? []).map((button, index) => (
              <div key={`${button.type}-${index}`} className="rounded-md border p-3 space-y-3">
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Tipo de botón</Label>
                    <Select
                      value={button.type}
                      onValueChange={(type: MetaTemplateButtonType) => {
                        const next = [...(buttons?.buttons ?? [])]
                        next[index] = { ...next[index], type }
                        setButtons(next)
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        {BUTTON_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Texto</Label>
                    <Input
                      value={button.text ?? ""}
                      onChange={(event) => {
                        const next = [...(buttons?.buttons ?? [])]
                        next[index] = { ...next[index], text: event.target.value }
                        setButtons(next)
                      }}
                      placeholder="Texto del botón"
                    />
                  </div>
                </div>

                {button.type === "URL" ? (
                  <div className="space-y-2">
                    <Label>URL (puede usar {`{{1}}`} al final para enlace dinámico)</Label>
                    <Input
                      value={button.url ?? ""}
                      onChange={(event) => {
                        const next = [...(buttons?.buttons ?? [])]
                        next[index] = { ...next[index], url: event.target.value }
                        setButtons(next)
                      }}
                      placeholder="https://tusitio.com/eventos/{{1}}"
                    />
                    {button.url && /\{\{1\}\}/.test(button.url) ? (
                      <Input
                        value={button.example?.[0] ?? ""}
                        onChange={(event) => {
                          const next = [...(buttons?.buttons ?? [])]
                          next[index] = { ...next[index], example: [event.target.value] }
                          setButtons(next)
                        }}
                        placeholder="URL completa de ejemplo (ej: https://tusitio.com/eventos/123)"
                      />
                    ) : null}
                  </div>
                ) : null}

                {button.type === "PHONE_NUMBER" ? (
                  <div className="space-y-2">
                    <Label>Número telefónico</Label>
                    <Input
                      value={button.phone_number ?? ""}
                      onChange={(event) => {
                        const next = [...(buttons?.buttons ?? [])]
                        next[index] = { ...next[index], phone_number: event.target.value }
                        setButtons(next)
                      }}
                      placeholder="+573001234567"
                    />
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const next = (buttons?.buttons ?? []).filter((_, idx) => idx !== index)
                      if (next.length === 0) {
                        onChange(removeComponent(value, "BUTTONS"))
                        return
                      }
                      setButtons(next)
                    }}
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Eliminar botón
                  </Button>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setButtons([
                  ...(buttons?.buttons ?? []),
                  {
                    type: "QUICK_REPLY",
                    text: "",
                  },
                ])
              }
            >
              <Plus className="h-4 w-4 mr-1" />
              Agregar botón
            </Button>
          </div>
        ) : null}
      </div>

      {/* VISTA PREVIA WHATSAPP */}
      {!hideInlinePreview && (previewBodyText || previewHeaderText) ? (
        <div className="rounded-lg border bg-[#efeae2] dark:bg-muted/40 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Eye className="h-3.5 w-3.5" />
            Vista previa en WhatsApp
          </div>
          <div className="max-w-md rounded-xl rounded-tl-none border bg-background p-3.5 shadow-sm space-y-1.5 text-sm">
            {isMediaHeader && headerEnabled ? (
              <div className="rounded-md bg-muted px-3 py-6 text-center text-xs text-muted-foreground">
                [{HEADER_FORMAT_LABELS[header?.format || ""] ?? header?.format} adjunto]
              </div>
            ) : null}
            {previewHeaderText ? (
              <p className="font-semibold text-foreground">{previewHeaderText}</p>
            ) : null}
            <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">
              {previewBodyText}
            </p>
            {footer?.text ? (
              <p className="text-xs text-muted-foreground">{footer.text}</p>
            ) : null}
            <div className="flex justify-end text-[10px] text-muted-foreground pt-0.5">
              12:30 p. m. ✓✓
            </div>
            {buttons?.buttons?.length ? (
              <div className="pt-2 border-t flex flex-wrap gap-1.5">
                {buttons.buttons.map((b, i) => (
                  <Badge key={i} variant="outline" className="text-xs font-normal text-primary">
                    {b.text || BUTTON_TYPE_LABELS[b.type] || b.type}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
