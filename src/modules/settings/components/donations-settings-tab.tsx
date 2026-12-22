import { useEffect, useRef, useState } from "react"
import { Coins, HandCoins, ImagePlus, Loader2, MessageSquareText, Plus, QrCode, Save, SlidersHorizontal, X } from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance } from "@/shared/api"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Switch } from "@/shared/components/ui/switch"
import { Textarea } from "@/shared/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

interface DonationTypeConfig {
  value: string
  label: string
  enabled: boolean
  min_amount: number
  max_mode: "BANK_MAX" | "CUSTOM"
  max_amount: number
}

interface DonationsSettings {
  donations_enabled: boolean
  breb_key_text: string
  breb_qr_url: string | null
  breb_instructions: string
  donations_whatsapp_number?: string
  donations_public_url: string
  donations_types_config?: DonationTypeConfig[]
  donations_suggested_amounts?: number[]
}

const DEFAULT_SUGGESTED_AMOUNTS = [10000, 20000, 50000, 100000, 200000]

interface MetaApprovedTemplate {
  id: string
  name: string
  language: string
  status: string
  category?: string
  components?: Array<{ type: string; text?: string }>
}

interface NotificationTemplateMappingRecord {
  id: string
  notification_key: string
  display_name: string
  meta_template_name: string
  language: string
  variable_mapping?: Record<string, unknown> | null
  is_active: boolean
}

interface DonationWaTemplateForm {
  id?: string
  notification_key: "DONATION_APPROVED" | "DONATION_REJECTED"
  display_name: string
  description: string
  meta_template_name: string
  language: string
  is_active: boolean
  body_tokens: string[]
}

const DONATION_TOKEN_OPTIONS = [
  { value: "first_name", label: "Primer nombre del donante" },
  { value: "donor_name", label: "Nombre completo del donante" },
  { value: "deposit_type", label: "Tipo de aporte (Ofrenda / Diezmo)" },
  { value: "amount", label: "Valor del aporte ($ COP)" },
  { value: "total_charged", label: "Total pagado ($ COP)" },
  { value: "payment_method", label: "Método de pago (QR Bre-B, PSE, etc.)" },
  { value: "date_time", label: "Fecha y hora (Colombia)" },
  { value: "reference", label: "Referencia (DON-...)" },
  { value: "transaction_id", label: "ID de transacción Bold" },
  { value: "status", label: "Estado (Aprobado / Rechazado)" },
]

const DONATION_CONTEXT_VARIABLES: TemplateContextVariable[] = [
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
]

const DONATION_PREVIEW_DATA: Record<string, string> = {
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
}

function extractBodyVariables(tpl?: MetaApprovedTemplate | null): string[] {
  if (!tpl?.components) return []
  const body = tpl.components.find((c) => c.type?.toUpperCase() === "BODY")
  if (!body?.text) return []
  const matches = body.text.match(/\{\{[^}]+\}\}/g) || []
  return matches
}

function parseExistingBodyTokens(raw: unknown, fallback: string[]): string[] {
  if (!raw || typeof raw !== "object") return fallback
  const obj = raw as Record<string, unknown>
  if (Array.isArray(obj.body)) {
    return obj.body.map((item: any) =>
      typeof item === "string" ? item : String(item?.token ?? item?.key ?? "first_name")
    )
  }
  const numericEntries = Object.entries(obj)
    .filter(([k, v]) => /^\d+$/.test(k) && typeof v === "string")
    .sort(([a], [b]) => Number(a) - Number(b))
  if (numericEntries.length > 0) {
    return numericEntries.map(([, v]) => String(v))
  }
  return fallback
}

const DEFAULT_WA_TEMPLATES: DonationWaTemplateForm[] = [
  {
    notification_key: "DONATION_APPROVED",
    display_name: "Comprobante de aporte aprobado",
    description: "Se envía por WhatsApp (SARA) cuando el pago en línea queda confirmado.",
    meta_template_name: "",
    language: "es_CO",
    is_active: true,
    body_tokens: ["first_name", "deposit_type", "amount", "payment_method", "reference"],
  },
  {
    notification_key: "DONATION_REJECTED",
    display_name: "Aviso de aporte rechazado",
    description: "Se envía por WhatsApp (SARA) si la transacción es rechazada.",
    meta_template_name: "",
    language: "es_CO",
    is_active: false,
    body_tokens: ["first_name", "deposit_type", "amount", "reference"],
  },
]

const DEFAULT_TYPES: DonationTypeConfig[] = [
  { value: "OFRENDA", label: "Ofrenda", enabled: true, min_amount: 1000, max_mode: "BANK_MAX", max_amount: 10000000 },
  { value: "DIEZMO", label: "Diezmo", enabled: true, min_amount: 1000, max_mode: "BANK_MAX", max_amount: 10000000 },
  { value: "OFRENDA_ESPECIAL", label: "Ofrenda especial", enabled: false, min_amount: 1000, max_mode: "BANK_MAX", max_amount: 10000000 },
  { value: "OTRO", label: "Otro aporte", enabled: false, min_amount: 1000, max_mode: "BANK_MAX", max_amount: 10000000 },
]

function formatCurrencyInput(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return ""
  return new Intl.NumberFormat("es-CO").format(val)
}

interface DonationsSettingsTabProps {
  canManage: boolean
}

export function DonationsSettingsTab({ canManage }: DonationsSettingsTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [data, setData] = useState<DonationsSettings | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [key, setKey] = useState("")
  const [whatsappNumber, setWhatsappNumber] = useState("")
  const [instructions, setInstructions] = useState("")
  const [typesConfig, setTypesConfig] = useState<DonationTypeConfig[]>(DEFAULT_TYPES)
  const [suggestedAmounts, setSuggestedAmounts] = useState<number[]>(DEFAULT_SUGGESTED_AMOUNTS)
  const [newSuggestedInput, setNewSuggestedInput] = useState("")
  const [metaTemplates, setMetaTemplates] = useState<MetaApprovedTemplate[]>([])
  const [waTemplates, setWaTemplates] = useState<DonationWaTemplateForm[]>(DEFAULT_WA_TEMPLATES)
  const fileRef = useRef<HTMLInputElement>(null)

  const apply = (d: DonationsSettings) => {
    setData(d)
    setEnabled(Boolean(d.donations_enabled))
    setKey(d.breb_key_text || "")
    setWhatsappNumber(d.donations_whatsapp_number || "")
    setInstructions(d.breb_instructions || "")
    if (Array.isArray(d.donations_types_config) && d.donations_types_config.length > 0) {
      setTypesConfig(d.donations_types_config)
    } else {
      setTypesConfig(DEFAULT_TYPES)
    }
    if (Array.isArray(d.donations_suggested_amounts) && d.donations_suggested_amounts.length > 0) {
      setSuggestedAmounts(d.donations_suggested_amounts)
    } else {
      setSuggestedAmounts(DEFAULT_SUGGESTED_AMOUNTS)
    }
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [donRes, metaRes, mapRes] = await Promise.allSettled([
          axiosInstance.get(API_ENDPOINTS.SETTINGS.DONATIONS),
          axiosInstance.get(API_ENDPOINTS.META_TEMPLATES.LIST),
          axiosInstance.get(API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATES),
        ])

        if (!active) return

        if (donRes.status === "fulfilled") {
          apply(donRes.value.data?.data ?? donRes.value.data)
        } else {
          toast.error("No se pudo cargar la configuración de donaciones")
        }

        if (metaRes.status === "fulfilled") {
          const payload = metaRes.value.data?.data ?? metaRes.value.data
          const rawList = Array.isArray(payload?.templates)
            ? payload.templates
            : Array.isArray(payload?.data)
              ? payload.data
              : Array.isArray(payload)
                ? payload
                : []
          setMetaTemplates(
            rawList.filter((t: MetaApprovedTemplate) => (t.status || "").toUpperCase() === "APPROVED")
          )
        }

        if (mapRes.status === "fulfilled") {
          const mappings: NotificationTemplateMappingRecord[] =
            mapRes.value.data?.data ?? mapRes.value.data ?? []
          if (Array.isArray(mappings)) {
            setWaTemplates(
              DEFAULT_WA_TEMPLATES.map((def) => {
                const found = mappings.find(
                  (m) => m.notification_key.toUpperCase() === def.notification_key
                )
                if (!found) return def
                return {
                  ...def,
                  id: String(found.id),
                  meta_template_name: found.meta_template_name || "",
                  language: found.language || "es_CO",
                  is_active: Boolean(found.is_active),
                  body_tokens: parseExistingBodyTokens(found.variable_mapping, def.body_tokens),
                }
              })
            )
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const updateTypeRow = (value: string, patch: Partial<DonationTypeConfig>) => {
    setTypesConfig((prev) =>
      prev.map((row) => {
        if (row.value !== value) return row
        const next = { ...row, ...patch }
        if (next.max_mode === "BANK_MAX") {
          next.max_amount = 10000000
        }
        return next
      })
    )
  }

  const handleAddSuggested = () => {
    const num = Number(newSuggestedInput.replace(/\D/g, ""))
    if (!Number.isFinite(num) || num < 1000 || num > 10000000) {
      toast.error("Ingresa un monto sugerido entre $ 1.000 y $ 10.000.000")
      return
    }
    if (suggestedAmounts.includes(num)) {
      setNewSuggestedInput("")
      return
    }
    if (suggestedAmounts.length >= 8) {
      toast.error("Puedes configurar máximo 8 montos sugeridos")
      return
    }
    setSuggestedAmounts((prev) => [...prev, num].sort((a, b) => a - b))
    setNewSuggestedInput("")
  }

  const handleRemoveSuggested = (amt: number) => {
    if (suggestedAmounts.length <= 1) {
      toast.error("Debe quedar al menos un monto sugerido")
      return
    }
    setSuggestedAmounts((prev) => prev.filter((x) => x !== amt))
  }

  const updateWaTemplateRow = (
    keyName: DonationWaTemplateForm["notification_key"],
    patch: Partial<DonationWaTemplateForm>
  ) => {
    setWaTemplates((prev) =>
      prev.map((row) => (row.notification_key === keyName ? { ...row, ...patch } : row))
    )
  }

  const handleSelectMetaTemplate = (
    keyName: DonationWaTemplateForm["notification_key"],
    templateName: string
  ) => {
    if (!templateName || templateName === "__NONE__") {
      updateWaTemplateRow(keyName, { meta_template_name: "", is_active: false })
      return
    }
    const found = metaTemplates.find((t) => t.name === templateName)
    const vars = extractBodyVariables(found)
    const currentRow = waTemplates.find((r) => r.notification_key === keyName)
    const fallbackDefaults =
      DEFAULT_WA_TEMPLATES.find((d) => d.notification_key === keyName)?.body_tokens || []

    const nextTokens =
      vars.length > 0
        ? vars.map((_, idx) => currentRow?.body_tokens[idx] || fallbackDefaults[idx] || "first_name")
        : currentRow?.body_tokens || fallbackDefaults

    updateWaTemplateRow(keyName, {
      meta_template_name: templateName,
      language: found?.language || currentRow?.language || "es_CO",
      is_active: true,
      body_tokens: nextTokens,
    })
  }

  const handleSave = async () => {
    if (!typesConfig.some((t) => t.enabled)) {
      toast.error("Debe quedar al menos un tipo de aporte habilitado.")
      return
    }
    try {
      setSaving(true)
      const res = await axiosInstance.put(API_ENDPOINTS.SETTINGS.DONATIONS, {
        donations_enabled: enabled,
        breb_key_text: key,
        donations_whatsapp_number: whatsappNumber,
        breb_instructions: instructions,
        donations_types_config: typesConfig,
        donations_suggested_amounts: suggestedAmounts,
      })
      apply(res.data?.data ?? res.data)

      // Guardar mapeos de plantillas WhatsApp (DONATION_APPROVED / DONATION_REJECTED)
      const updatedWa = [...waTemplates]
      for (let i = 0; i < updatedWa.length; i++) {
        const row = updatedWa[i]
        if (!row.meta_template_name.trim()) continue

        const bodyPayload = {
          notification_key: row.notification_key,
          display_name: row.display_name,
          description: row.description,
          meta_template_name: row.meta_template_name.trim(),
          language: row.language || "es_CO",
          is_active: row.is_active,
          variable_mapping: {
            body: row.body_tokens,
          },
        }

        if (row.id) {
          await axiosInstance.put(
            API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATE_DETAIL(row.id),
            bodyPayload
          )
        } else {
          const created = await axiosInstance.post(
            API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATES,
            bodyPayload
          )
          const createdId = created.data?.data?.id
          if (createdId) {
            updatedWa[i] = { ...row, id: String(createdId) }
          }
        }
      }
      setWaTemplates(updatedWa)

      toast.success("Configuración de donaciones guardada")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo guardar")
    } finally {
      setSaving(false)
    }
  }

  const handleUpload = async (file?: File | null) => {
    if (!file) return
    try {
      setUploading(true)
      const form = new FormData()
      form.append("image", file)
      const res = await axiosInstance.post(API_ENDPOINTS.SETTINGS.DONATIONS_QR, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      apply(res.data?.data ?? res.data)
      toast.success("Código QR Bre-B actualizado")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo subir el QR")
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <HandCoins className="h-5 w-5 text-primary" />
          Donaciones, pasarela Bold y llave Bre-B
        </CardTitle>
        <CardDescription>
          Administra los tipos de aporte disponibles en /donar, sus límites de monto y los datos Bre-B que entrega SARA.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label className="text-sm font-medium">Donaciones habilitadas</Label>
                <p className="text-xs text-muted-foreground">
                  Activa los aportes en línea en /donar y la entrega de información de donación por SARA.
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!canManage} />
            </div>

            {/* Tipos de aporte y límites */}
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <div>
                  <Label className="text-sm font-semibold">Tipos de aporte y límites (/donar)</Label>
                  <p className="text-xs text-muted-foreground">
                    Activa los tipos visibles al público y define si usan el límite máximo del banco ($ 10.000.000) o uno personalizado.
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {typesConfig.map((row) => (
                  <div
                    key={row.value}
                    className={`rounded-lg border p-3.5 space-y-3 transition-colors ${
                      row.enabled ? "bg-card" : "bg-muted/30 opacity-75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={row.enabled}
                          onCheckedChange={(v) => updateTypeRow(row.value, { enabled: v })}
                          disabled={!canManage}
                        />
                        <span className="font-medium text-sm">{row.label}</span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {row.value}
                        </Badge>
                      </div>
                      <Badge variant={row.enabled ? "default" : "secondary"}>
                        {row.enabled ? "Visible" : "Oculto"}
                      </Badge>
                    </div>

                    {row.enabled && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Mínimo (COP)</Label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                              $
                            </span>
                            <Input
                              className="pl-7"
                              inputMode="numeric"
                              value={formatCurrencyInput(row.min_amount)}
                              onChange={(e) => {
                                const num = Number(e.target.value.replace(/\D/g, "")) || 1000
                                updateTypeRow(row.value, { min_amount: num })
                              }}
                              disabled={!canManage}
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Límite máximo</Label>
                          <Select
                            value={row.max_mode}
                            onValueChange={(v) =>
                              updateTypeRow(row.value, { max_mode: v as "BANK_MAX" | "CUSTOM" })
                            }
                            disabled={!canManage}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="BANK_MAX">Máximo del banco ($ 10.000.000)</SelectItem>
                              <SelectItem value="CUSTOM">Límite personalizado</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Monto máximo (COP)</Label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                              $
                            </span>
                            <Input
                              className="pl-7"
                              inputMode="numeric"
                              value={formatCurrencyInput(
                                row.max_mode === "BANK_MAX" ? 10000000 : row.max_amount
                              )}
                              onChange={(e) => {
                                const num = Number(e.target.value.replace(/\D/g, "")) || 10000000
                                updateTypeRow(row.value, { max_amount: Math.min(10000000, num) })
                              }}
                              disabled={!canManage || row.max_mode === "BANK_MAX"}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Montos sugeridos rápidos */}
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-primary" />
                <div>
                  <Label className="text-sm font-semibold">Aportes sugeridos rápidos (/donar)</Label>
                  <p className="text-xs text-muted-foreground">
                    Botones de selección rápida que ve el donante al elegir el monto (máximo 8).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {suggestedAmounts.map((amt) => (
                  <Badge
                    key={amt}
                    variant="secondary"
                    className="pl-3 pr-1.5 py-1.5 text-sm font-medium flex items-center gap-1.5"
                  >
                    <span>$ {formatCurrencyInput(amt)}</span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSuggested(amt)}
                        className="rounded-full p-0.5 hover:bg-muted-foreground/20 transition-colors"
                        aria-label={`Quitar ${amt}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </Badge>
                ))}
              </div>

              {canManage && (
                <div className="flex items-center gap-2 max-w-xs">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                      $
                    </span>
                    <Input
                      className="pl-7"
                      inputMode="numeric"
                      placeholder="Ej. 50.000"
                      value={
                        newSuggestedInput
                          ? formatCurrencyInput(Number(newSuggestedInput.replace(/\D/g, "")))
                          : ""
                      }
                      onChange={(e) => setNewSuggestedInput(e.target.value.replace(/\D/g, ""))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          handleAddSuggested()
                        }
                      }}
                    />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={handleAddSuggested}>
                    <Plus className="h-4 w-4 mr-1" />
                    Agregar
                  </Button>
                </div>
              )}
            </div>

            {/* Plantillas WhatsApp (SARA) para comprobantes de donación */}
            <div className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-primary" />
                <div>
                  <Label className="text-sm font-semibold">
                    Notificaciones WhatsApp vía SARA (Plantillas Meta)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Selecciona la plantilla aprobada en Meta para notificar automáticamente el resultado de las transferencias en línea.
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {waTemplates.map((row) => {
                  const selectedMeta = metaTemplates.find((t) => t.name === row.meta_template_name)
                  const detectedVars = extractBodyVariables(selectedMeta)

                  return (
                    <div key={row.notification_key} className="rounded-lg border p-3.5 space-y-3 bg-card">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{row.display_name}</span>
                            <Badge variant="outline" className="text-[10px] font-mono">
                              {row.notification_key}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">{row.description}</p>
                        </div>
                        <Switch
                          checked={row.is_active}
                          onCheckedChange={(v) =>
                            updateWaTemplateRow(row.notification_key, { is_active: v })
                          }
                          disabled={!canManage || !row.meta_template_name}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
                        <div className="md:col-span-3">
                          <WhatsAppTemplatePicker
                            value={row.meta_template_name}
                            onChange={(name) => handleSelectMetaTemplate(row.notification_key, name)}
                            label="Plantilla de WhatsApp (Meta)"
                            placeholder="Buscar o seleccionar plantilla..."
                            allowEmpty
                            emptyLabel="Sin plantilla (desactivado)"
                            disabled={!canManage}
                            contextVariables={DONATION_CONTEXT_VARIABLES}
                            previewData={DONATION_PREVIEW_DATA}
                            contextLabel={row.display_name}
                            defaultNewTemplateName={
                              row.notification_key === "DONATION_APPROVED"
                                ? "confirmacion_aporte"
                                : "aviso_aporte_rechazado"
                            }
                            showPreview
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">Idioma</Label>
                          <Input
                            value={row.language}
                            onChange={(e) =>
                              updateWaTemplateRow(row.notification_key, { language: e.target.value })
                            }
                            placeholder="es_CO"
                            disabled={!canManage}
                          />
                        </div>
                      </div>

                      {row.meta_template_name && detectedVars.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <Label className="text-xs font-medium">
                            Mapeo de variables de la plantilla
                          </Label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {detectedVars.map((varLabel, idx) => (
                              <div key={`${varLabel}-${idx}`} className="flex items-center gap-2">
                                <Badge variant="secondary" className="font-mono text-xs shrink-0">
                                  {varLabel}
                                </Badge>
                                <Select
                                  value={row.body_tokens[idx] || "first_name"}
                                  onValueChange={(val) => {
                                    const next = [...row.body_tokens]
                                    next[idx] = val
                                    updateWaTemplateRow(row.notification_key, { body_tokens: next })
                                  }}
                                  disabled={!canManage}
                                >
                                  <SelectTrigger className="h-8 text-xs flex-1">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {DONATION_TOKEN_OPTIONS.map((opt) => (
                                      <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="breb-key">Llave Bre-B oficial</Label>
                <Input
                  id="breb-key"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="@iglesia, correo, celular o llave alfanumérica"
                  disabled={!canManage}
                />
                <p className="text-xs text-muted-foreground">
                  Se usa para validar que el comprobante recibido fue enviado a la llave de la iglesia.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="donations-wa-number">WhatsApp de SARA (comprobantes Bre-B)</Label>
                <Input
                  id="donations-wa-number"
                  inputMode="numeric"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value.replace(/[^\d+\s-]/g, ""))}
                  placeholder="Ej. 573118533831"
                  disabled={!canManage}
                />
                <p className="text-xs text-muted-foreground">
                  Número usado en el botón "Enviar comprobante a SARA" de /donar (con indicativo, ej. 57...).
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="breb-instructions">Instrucciones para el donante</Label>
              <Textarea
                id="breb-instructions"
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                disabled={!canManage}
              />
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <QrCode className="h-4 w-4" /> Código QR Bre-B
              </Label>
              <div className="flex flex-col sm:flex-row items-start gap-4">
                {data?.breb_qr_url ? (
                  <img
                    src={data.breb_qr_url}
                    alt="QR Bre-B"
                    className="h-44 w-44 rounded-lg border object-contain bg-white"
                  />
                ) : (
                  <Badge variant="outline">Sin QR cargado</Badge>
                )}
                {canManage && (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleUpload(e.target.files?.[0])}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploading ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <ImagePlus className="h-4 w-4 mr-2" />
                      )}
                      {data?.breb_qr_url ? "Reemplazar QR" : "Subir QR"}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {canManage && (
              <Button onClick={handleSave} disabled={saving || !data}>
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Guardar cambios
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
