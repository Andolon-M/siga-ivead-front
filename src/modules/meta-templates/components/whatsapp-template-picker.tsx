import { useCallback, useEffect, useMemo, useState } from "react"
import { Eye, Loader2, Pencil, Plus, RefreshCw } from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { metaTemplatesService } from "../services/meta-templates.service"
import { CreateTemplateDialog } from "./create-template-dialog"
import { EditTemplateDialog } from "./edit-template-dialog"
import type {
  CreateMetaTemplateData,
  MetaTemplate,
  TemplateContextVariable,
  UpdateMetaTemplateData,
} from "../types"

const NONE_VALUE = "__NONE__"

const STATUS_LABELS: Record<string, string> = {
  APPROVED: "Aprobada",
  PENDING: "En revisión",
  REJECTED: "Rechazada",
  PAUSED: "Pausada",
}

export interface WhatsAppTemplatePickerProps {
  value: string
  onChange: (templateName: string) => void
  contextVariables?: TemplateContextVariable[]
  previewData?: Record<string, string>
  defaultNewTemplateName?: string
  label?: string
  placeholder?: string
  disabled?: boolean
  allowEmpty?: boolean
  emptyLabel?: string
  showPreview?: boolean
}

function renderTemplateText(
  text: string | undefined,
  example: Record<string, unknown> | undefined,
  previewData?: Record<string, string>
): string {
  if (!text) return ""
  const bodyPos = Array.isArray(example?.body_text)
    ? ((example?.body_text as string[][])[0] ?? [])
    : []
  const headerPos = Array.isArray(example?.header_text)
    ? (example?.header_text as string[])
    : []
  const bodyNamed = Array.isArray(example?.body_text_named_params)
    ? (example?.body_text_named_params as Array<{ param_name: string; example: string }>)
    : []
  const headerNamed = Array.isArray(example?.header_text_named_params)
    ? (example?.header_text_named_params as Array<{ param_name: string; example: string }>)
    : []

  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (full, rawToken) => {
    const token = String(rawToken).trim()
    if (previewData?.[token]?.trim()) {
      return previewData[token].trim()
    }
    if (/^\d+$/.test(token)) {
      const idx = Number(token)
      const val = bodyPos[idx - 1] || headerPos[idx - 1]
      return val?.trim() || full
    }
    const namedVal =
      bodyNamed.find((p) => p.param_name === token)?.example ||
      headerNamed.find((p) => p.param_name === token)?.example
    return namedVal?.trim() || full
  })
}

export function WhatsAppTemplatePicker({
  value,
  onChange,
  contextVariables,
  previewData,
  defaultNewTemplateName,
  label = "Plantilla de WhatsApp (Meta)",
  placeholder = "Selecciona una plantilla de Meta",
  disabled = false,
  allowEmpty = false,
  emptyLabel = "Sin plantilla asignada",
  showPreview = true,
}: WhatsAppTemplatePickerProps) {
  const [templates, setTemplates] = useState<MetaTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const loadTemplates = useCallback(async () => {
    try {
      setLoading(true)
      setLoadFailed(false)
      const res = await metaTemplatesService.listTemplates()
      const list = Array.isArray(res?.templates) ? res.templates : []
      // Mostrar primero las aprobadas, luego pendientes
      const sorted = [...list].sort((a, b) => {
        if (a.status === "APPROVED" && b.status !== "APPROVED") return -1
        if (a.status !== "APPROVED" && b.status === "APPROVED") return 1
        return a.name.localeCompare(b.name)
      })
      setTemplates(sorted)
    } catch {
      setLoadFailed(true)
      setTemplates([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTemplates()
  }, [loadTemplates])

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.name === value) ?? null,
    [templates, value]
  )

  const handleCreateSubmit = async (payload: CreateMetaTemplateData) => {
    const created = await metaTemplatesService.createTemplate(payload)
    await loadTemplates()
    if (created?.name) {
      onChange(created.name)
    } else if (payload.name) {
      onChange(payload.name)
    }
  }

  const handleEditSubmit = async (templateId: string, payload: UpdateMetaTemplateData) => {
    await metaTemplatesService.updateTemplate(templateId, payload)
    await loadTemplates()
  }

  const headerComp = selectedTemplate?.components?.find((c) => c.type === "HEADER")
  const bodyComp = selectedTemplate?.components?.find((c) => c.type === "BODY")
  const footerComp = selectedTemplate?.components?.find((c) => c.type === "FOOTER")
  const buttonsComp = selectedTemplate?.components?.find((c) => c.type === "BUTTONS")

  const previewHeader =
    headerComp?.format === "TEXT"
      ? renderTemplateText(headerComp.text, headerComp.example, previewData)
      : null
  const previewBody = renderTemplateText(bodyComp?.text, bodyComp?.example, previewData)

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-medium">{label}</Label>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={disabled || loading}
            onClick={() => void loadTemplates()}
            title="Actualizar plantillas desde Meta"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {selectedTemplate ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-3 w-3 mr-1" />
              Editar
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={disabled}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3 w-3 mr-1" />
            Nueva
          </Button>
        </div>
      </div>

      {loadFailed || (templates.length === 0 && !loading) ? (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Nombre de plantilla en Meta (ej: recordatorio_evento)"
          className="font-mono text-xs"
          disabled={disabled}
        />
      ) : (
        <Select
          value={value || (allowEmpty ? NONE_VALUE : "")}
          onValueChange={(next) => onChange(next === NONE_VALUE ? "" : next)}
          disabled={disabled || loading}
        >
          <SelectTrigger className="w-full min-w-0 [&>span]:truncate">
            {loading ? (
              <span className="inline-flex items-center gap-2 text-muted-foreground text-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Cargando plantillas de Meta...
              </span>
            ) : (
              <SelectValue placeholder={placeholder} />
            )}
          </SelectTrigger>
          <SelectContent>
            {allowEmpty ? <SelectItem value={NONE_VALUE}>{emptyLabel}</SelectItem> : null}
            {value && !templates.some((t) => t.name === value) ? (
              <SelectItem value={value}>{value} (personalizada)</SelectItem>
            ) : null}
            {templates.map((tpl) => (
              <SelectItem key={tpl.id} value={tpl.name}>
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono text-xs">{tpl.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    ({STATUS_LABELS[tpl.status] ?? tpl.status})
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {/* Vista previa en vivo con los datos reales del registro */}
      {showPreview && selectedTemplate && previewBody ? (
        <div className="rounded-lg border bg-[#efeae2] dark:bg-muted/40 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Eye className="h-3 w-3" />
              Vista previa en WhatsApp
            </span>
            <Badge
              variant="outline"
              className={
                selectedTemplate.status === "APPROVED"
                  ? "text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                  : "text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
              }
            >
              {STATUS_LABELS[selectedTemplate.status] ?? selectedTemplate.status}
            </Badge>
          </div>
          <div className="rounded-xl rounded-tl-none border bg-background p-3 shadow-xs space-y-1 text-xs">
            {headerComp && ["IMAGE", "VIDEO", "DOCUMENT"].includes(headerComp.format || "") ? (
              <div className="rounded bg-muted px-2 py-3 text-center text-[11px] text-muted-foreground">
                [Archivo {headerComp.format}]
              </div>
            ) : null}
            {previewHeader ? (
              <p className="font-semibold text-foreground">{previewHeader}</p>
            ) : null}
            <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">{previewBody}</p>
            {footerComp?.text ? (
              <p className="text-[11px] text-muted-foreground">{footerComp.text}</p>
            ) : null}
            <div className="flex justify-end text-[10px] text-muted-foreground">
              12:30 p. m. ✓✓
            </div>
            {buttonsComp?.buttons?.length ? (
              <div className="pt-1.5 border-t flex flex-wrap gap-1">
                {buttonsComp.buttons.map((b, i) => (
                  <Badge key={i} variant="outline" className="text-[10px] font-normal text-primary">
                    {b.text || b.type}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <CreateTemplateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={handleCreateSubmit}
        contextVariables={contextVariables}
        previewData={previewData}
        defaultName={defaultNewTemplateName}
      />

      <EditTemplateDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        template={selectedTemplate}
        onSubmit={handleEditSubmit}
        contextVariables={contextVariables}
        previewData={previewData}
      />
    </div>
  )
}
