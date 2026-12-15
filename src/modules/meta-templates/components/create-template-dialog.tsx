import { useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Button } from "@/shared/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { TemplateComponentsEditor } from "./template-components-editor"
import {
  buildCreatePayload,
  createEmptyTemplateFormState,
  sanitizeTemplateName,
  validateTemplateFormState,
  type MetaTemplateFormState,
} from "./template-form.utils"
import type { CreateMetaTemplateData, MetaParameterFormat, TemplateContextVariable } from "../types"

interface CreateTemplateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: CreateMetaTemplateData) => Promise<void>
  contextVariables?: TemplateContextVariable[]
  previewData?: Record<string, string>
  defaultName?: string
}

const CATEGORIES = [
  { value: "UTILITY", label: "Utilidad (recordatorios y avisos)" },
  { value: "MARKETING", label: "Marketing (invitaciones y difusión)" },
  { value: "AUTHENTICATION", label: "Autenticación (códigos)" },
]

export function CreateTemplateDialog({
  open,
  onOpenChange,
  onSubmit,
  contextVariables,
  previewData,
  defaultName,
}: CreateTemplateDialogProps) {
  const [form, setForm] = useState<MetaTemplateFormState>(() => ({
    ...createEmptyTemplateFormState(),
    ...(defaultName ? { name: sanitizeTemplateName(defaultName) } : {}),
  }))
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const validationError = useMemo(() => validateTemplateFormState(form), [form])

  const handleCreate = async () => {
    setServerError(null)
    const error = validateTemplateFormState(form)
    if (error) {
      toast.error(error)
      return
    }
    try {
      setSubmitting(true)
      await onSubmit(buildCreatePayload(form))
      toast.success("Plantilla enviada a Meta para aprobación")
      setForm(createEmptyTemplateFormState())
      onOpenChange(false)
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Error al crear la plantilla en Meta"
      setServerError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setServerError(null)
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear plantilla de WhatsApp (Meta)</DialogTitle>
          <DialogDescription>
            Configura el nombre, variables personalizables y ejemplos requeridos por Meta para su aprobación.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid md:grid-cols-4 gap-3 items-start">
            <div className="space-y-1.5 md:col-span-2">
              <Label>Nombre</Label>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                onBlur={() =>
                  setForm((current) => ({
                    ...current,
                    name: sanitizeTemplateName(current.name),
                  }))
                }
                placeholder="ej. recordatorio_reunion_ministerio"
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Solo minúsculas, números y guiones bajos (se formatea automáticamente).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Idioma</Label>
              <Input
                value={form.language}
                onChange={(event) =>
                  setForm((current) => ({ ...current, language: event.target.value }))
                }
                placeholder="es_CO"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Categoría</Label>
              <Select
                value={form.category}
                onValueChange={(value) =>
                  setForm((current) => ({ ...current, category: value }))
                }
              >
                <SelectTrigger>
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

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
            <div className="space-y-0.5">
              <Label className="text-xs font-medium">Formato de variables personalizables</Label>
              <p className="text-[11px] text-muted-foreground">
                Elige si insertarás variables con nombre (ej. {`{{user_name}}`}) o numéricas (ej. {`{{1}}`}).
              </p>
            </div>
            <Select
              value={form.parameterFormat}
              onValueChange={(value: MetaParameterFormat) =>
                setForm((current) => ({ ...current, parameterFormat: value }))
              }
            >
              <SelectTrigger className="w-[220px] h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NAMED">Con nombre ({`{{user_name}}`})</SelectItem>
                <SelectItem value="POSITIONAL">Posicional ({`{{1}}, {{2}}`})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <TemplateComponentsEditor
            value={form.components}
            parameterFormat={form.parameterFormat}
            contextVariables={contextVariables}
            previewData={previewData}
            onChange={(components) => setForm((current) => ({ ...current, components }))}
          />

          {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}

          {serverError ? (
            <Alert variant="destructive">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleCreate} disabled={submitting || Boolean(validationError)}>
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Crear plantilla
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
