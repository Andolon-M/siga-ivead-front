import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, Eye, Loader2, RefreshCw, Search, XCircle } from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance } from "@/shared/api"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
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
import { Textarea } from "@/shared/components/ui/textarea"

interface Receipt {
  id: string
  image_url: string | null
  bank_reference: string | null
  bank_name: string | null
  payer_name: string | null
  destination_key: string | null
  deposit_type: string
  amount: number | null
  paid_at: string | null
  status: string
  review_notes: string | null
  created_at: string
  member: { id: string; full_name: string; tipo_dni: string | null; dni_user: string | null } | null
  contact: { name: string | null; phone: string | null } | null
  deposit: { id: string; reconciled_late: boolean } | null
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pendiente",
  AWAITING_MEMBER: "Sin miembro",
  CONFIRMED: "Confirmado",
  REJECTED: "Rechazado",
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  PENDING: "secondary",
  AWAITING_MEMBER: "outline",
  CONFIRMED: "default",
  REJECTED: "destructive",
}

const money = (n: number | null) =>
  n === null ? "—" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n)

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }) : "—"

export function ReconciliationPage() {
  const [loading, setLoading] = useState(true)
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [pending, setPending] = useState(0)
  const [status, setStatus] = useState("OPEN")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Receipt | null>(null)
  const [amount, setAmount] = useState("")
  const [depositType, setDepositType] = useState("OFRENDA")
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axiosInstance.get(API_ENDPOINTS.FINANCES.RECONCILIATION_RECEIPTS, {
        params: { status, search: search || undefined, limit: 50 },
      })
      const d = res.data?.data ?? res.data
      setReceipts(d.receipts ?? [])
      setPending(d.pending_count ?? 0)
    } catch {
      toast.error("No se pudieron cargar los comprobantes")
    } finally {
      setLoading(false)
    }
  }, [status, search])

  useEffect(() => {
    void load()
  }, [load])

  const open = (r: Receipt) => {
    setSelected(r)
    setAmount(r.amount ? String(r.amount) : "")
    setDepositType(r.deposit_type || "OFRENDA")
    setNotes("")
  }

  const confirm = async () => {
    if (!selected) return
    try {
      setBusy(true)
      const res = await axiosInstance.post(API_ENDPOINTS.FINANCES.RECONCILIATION_CONFIRM(selected.id), {
        amount: Number(amount),
        deposit_type: depositType,
        review_notes: notes || undefined,
      })
      toast.success(res.data?.message || "Comprobante confirmado")
      setSelected(null)
      void load()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo confirmar")
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    if (!selected) return
    if (!notes.trim()) {
      toast.error("Indica el motivo del rechazo en las notas")
      return
    }
    try {
      setBusy(true)
      await axiosInstance.post(API_ENDPOINTS.FINANCES.RECONCILIATION_REJECT(selected.id), {
        review_notes: notes,
      })
      toast.success("Comprobante rechazado")
      setSelected(null)
      void load()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo rechazar")
    } finally {
      setBusy(false)
    }
  }

  const isOpen = selected && (selected.status === "PENDING" || selected.status === "AWAITING_MEMBER")

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Conciliación de aportes</h1>
          <p className="text-muted-foreground mt-1">
            Comprobantes Bre-B recibidos por SARA. Confirma para registrar el ingreso en la semana abierta.
          </p>
        </div>
        <Badge variant="secondary" className="w-fit text-sm px-3 py-1.5">
          {pending} pendientes
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por referencia, nombre o documento"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="OPEN">Por revisar</SelectItem>
            <SelectItem value="CONFIRMED">Confirmados</SelectItem>
            <SelectItem value="REJECTED">Rechazados</SelectItem>
            <SelectItem value="ALL">Todos</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-10">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
        </div>
      ) : receipts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">No hay comprobantes en esta vista.</CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {receipts.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-lg">{money(r.amount)}</span>
                    <Badge variant={STATUS_VARIANT[r.status] ?? "outline"}>{STATUS_LABEL[r.status] ?? r.status}</Badge>
                    <Badge variant="outline">{r.deposit_type}</Badge>
                    {r.deposit?.reconciled_late && <Badge variant="outline">Conciliado tardíamente</Badge>}
                  </div>
                  <p className="text-sm truncate">
                    {r.member?.full_name || r.payer_name || r.contact?.name || "Sin identificar"}
                    {r.member?.dni_user ? ` · ${r.member.tipo_dni ?? ""} ${r.member.dni_user}` : ""}
                    {r.contact?.phone ? ` · ${r.contact.phone}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Pago: {fmtDate(r.paid_at)} · Recibido: {fmtDate(r.created_at)}
                    {r.bank_reference ? ` · Ref. ${r.bank_reference}` : ""}
                    {r.bank_name ? ` · ${r.bank_name}` : ""}
                  </p>
                </div>
                <Button variant="outline" onClick={() => open(r)}>
                  <Eye className="h-4 w-4 mr-2" /> Revisar
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Revisar comprobante</DialogTitle>
            <DialogDescription>
              Verifica la imagen contra los datos extraídos antes de confirmar el ingreso.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="grid md:grid-cols-2 gap-5">
              <div>
                {selected.image_url ? (
                  <a href={selected.image_url} target="_blank" rel="noreferrer">
                    <img
                      src={selected.image_url}
                      alt="Comprobante"
                      className="w-full max-h-[460px] object-contain rounded-lg border bg-muted"
                    />
                  </a>
                ) : (
                  <div className="h-48 rounded-lg border flex items-center justify-center text-sm text-muted-foreground">
                    Imagen no disponible
                  </div>
                )}
              </div>
              <div className="space-y-3 text-sm">
                <p>
                  <span className="text-muted-foreground">Pagador:</span> {selected.payer_name || "—"}
                </p>
                <p>
                  <span className="text-muted-foreground">Llave destino:</span> {selected.destination_key || "—"}
                </p>
                <p>
                  <span className="text-muted-foreground">Referencia:</span> {selected.bank_reference || "—"}
                </p>
                <p>
                  <span className="text-muted-foreground">Miembro:</span>{" "}
                  {selected.member?.full_name || "Sin asociar (se registrará con los datos del pagador)"}
                </p>
                {selected.review_notes && (
                  <p>
                    <span className="text-muted-foreground">Notas:</span> {selected.review_notes}
                  </p>
                )}
                {isOpen && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Monto (COP)</Label>
                      <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Tipo de aporte</Label>
                      <Select value={depositType} onValueChange={setDepositType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="OFRENDA">Ofrenda</SelectItem>
                          <SelectItem value="DIEZMO">Diezmo</SelectItem>
                          <SelectItem value="OFRENDA_ESPECIAL">Ofrenda especial</SelectItem>
                          <SelectItem value="OTRO">Otro</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Notas (obligatorias para rechazar)</Label>
                      <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {isOpen && (
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={busy} onClick={() => void reject()}>
                <XCircle className="h-4 w-4 mr-2" /> Rechazar
              </Button>
              <Button disabled={busy || !Number(amount)} onClick={() => void confirm()}>
                {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                Confirmar ingreso
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
