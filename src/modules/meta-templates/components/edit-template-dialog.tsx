import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Button } from "@/shared/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { TemplateComponentsEditor } from "./template-components-editor"
import {
  buildUpdatePayload,
  createTemplateFormStateFromTemplate,
  validateTemplateFormState,
  type MetaTemplateFormState,
} from "./template-form.utils"
import type { MetaTemplate, TemplateContextVariable, UpdateMetaTemplateData } from "../types"

interface EditTemplateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  template: MetaTemplate | null
  onSubmit: (templateId: string, payload: UpdateMetaTemplateData) => Promise<void>
  contextVariables?: TemplateContextVariable[]
  previewData?: Record<string, string>
}

const CATEGORIES = [
  { value: "UTILITY", label: "Utilidad (recordatorios y avisos)" },
  { value: "MARKETING", label: "Marketing (invitaciones y difusión)" },
  { value: "AUTHENTICATION", label: "Autenticación (códigos)" },
]

export function EditTemplateDialog({
  open,
  onOpenChange,
  template,
  onSubmit,
  contextVariables,
  previewData,
}: EditTemplateDialogProps) {
  const [form, setForm] = useState<MetaTemplateFormState | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  useEffect(() => {
    setServerError(null)
    if (!template) {
      setForm(null)
      return
    }
    setForm(createTemplateFormStateFromTemplate(template))
  }, [template, open])

  const validationError = useMemo(() => {
    if (!form) return null
    return validateTemplateFormState(form, true)
  }, [form])

  const handleUpdate = async () => {
    if (!template || !form) return
    setServerError(null)
    const error = validateTemplateFormState(form, true)
    if (error) {
      toast.error(error)
      return
    }
    try {
      setSubmitting(true)
      await onSubmit(template.id, buildUpdatePayload(form))
      toast.success("Plantilla actualizada y enviada a revisión en Meta")
      onOpenChange(false)
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Error al actualizar la plantilla en Meta"
      setServerError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar plantilla de WhatsApp</DialogTitle>
          <DialogDescription>
            Meta permite actualizar los componentes y la categoría (el nombre e idioma no se pueden modificar).
          </DialogDescription>
        </DialogHeader>

        {!form ? (
          <p className="text-sm text-muted-foreground">Selecciona una plantilla para editar.</p>
        ) : (
          <div className="space-y-5">
            <div className="grid md:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Nombre</Label>
                <Input value={form.name} disabled className="font-mono text-sm bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Idioma</Label>
                <Input value={form.language} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Categoría</Label>
                <Select
                  value={form.category}
                  onValueChange={(value) =>
                    setForm((current) => (current ? { ...current, category: value } : current))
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

            {template?.status === "APPROVED" ? (
              <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  Esta plantilla ya está aprobada en Meta. Si la modificas volverá a estado{" "}
                  <strong>En revisión</strong> (Meta limita a 1 edición cada 24h) y afectará a otras actividades que la usen.
                </AlertDescription>
              </Alert>
            ) : null}

            <TemplateComponentsEditor
              value={form.components}
              parameterFormat={form.parameterFormat}
              contextVariables={contextVariables}
              previewData={previewData}
              onChange={(components) =>
                setForm((current) => (current ? { ...current, components } : current))
              }
            />

            {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}

            {serverError ? (
              <Alert variant="destructive">
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            onClick={handleUpdate}
            disabled={submitting || !template || !form || Boolean(validationError)}
          >
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Guardar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
