import { useEffect, useRef, useState } from "react"
import { HandCoins, ImagePlus, Loader2, QrCode, Save } from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance } from "@/shared/api"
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

interface DonationsSettings {
  donations_enabled: boolean
  breb_key_text: string
  breb_qr_url: string | null
  breb_instructions: string
  donations_public_url: string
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
  const [instructions, setInstructions] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  const apply = (d: DonationsSettings) => {
    setData(d)
    setEnabled(Boolean(d.donations_enabled))
    setKey(d.breb_key_text || "")
    setInstructions(d.breb_instructions || "")
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const res = await axiosInstance.get(API_ENDPOINTS.SETTINGS.DONATIONS)
        if (active) apply(res.data?.data ?? res.data)
      } catch {
        toast.error("No se pudo cargar la configuración de donaciones")
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      const res = await axiosInstance.put(API_ENDPOINTS.SETTINGS.DONATIONS, {
        donations_enabled: enabled,
        breb_key_text: key,
        breb_instructions: instructions,
      })
      apply(res.data?.data ?? res.data)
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
          Donaciones y llave Bre-B
        </CardTitle>
        <CardDescription>
          SARA enviará este QR y esta llave a quien pregunte cómo dar su diezmo u ofrenda, y registrará los comprobantes
          para conciliación en Finanzas.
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
                <p className="text-xs text-muted-foreground">Activa la entrega de información de donación por SARA.</p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} disabled={!canManage} />
            </div>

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
              <Button onClick={handleSave} disabled={saving}>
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
