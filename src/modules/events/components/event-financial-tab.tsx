import { useMemo } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Button } from "@/shared/components/ui/button"
import { Badge } from "@/shared/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import {
  TrendingUp,
  PieChart,
  FileText,
  ExternalLink,
  Loader2,
  DollarSign,
} from "lucide-react"
import type {
  Attendee,
  Event,
  FinancialSummary,
  PaymentStatus,
} from "../types"

export interface EventFinancialTabProps {
  event: Event
  attendees: Attendee[]
  summary: FinancialSummary | null
  loading: boolean
}

const paymentBadgeVariant: Record<
  PaymentStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  PENDIENTE: "destructive",
  PARCIAL: "secondary",
  COMPLETO: "default",
  EXONERADO: "outline",
}

const CIRCLE_RADIUS = 70
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS

export function EventFinancialTab({
  event,
  attendees,
  summary,
  loading,
}: EventFinancialTabProps) {
  const hasPrice = Boolean(event.hasPrice ?? event.has_price)
  const eventPrice = Number(event.price ?? 0)

  // Usa summary del backend o calcula fallback desde attendees
  const computedSummary = useMemo<FinancialSummary>(() => {
    if (summary) {
      return summary
    }

    let full = 0
    let partial = 0
    let pending = 0
    let exempt = 0
    let totalCollected = 0

    for (const attendee of attendees) {
      const paid = Number(attendee.amountPaid ?? attendee.amount_paid ?? 0)
      totalCollected += paid
      const status = attendee.paidStatus ?? attendee.paid_status ?? "PENDIENTE"
      if (status === "COMPLETO") full++
      else if (status === "PARCIAL") partial++
      else if (status === "EXONERADO") exempt++
      else pending++
    }

    const billableCount = Math.max(attendees.length - exempt, 0)
    const totalExpected = hasPrice ? billableCount * eventPrice : 0
    const totalPending = Math.max(totalExpected - totalCollected, 0)
    const collectionPercentage =
      totalExpected > 0
        ? Math.min((totalCollected / totalExpected) * 100, 100)
        : hasPrice
          ? 0
          : 100

    return {
      total_expected: totalExpected,
      total_collected: totalCollected,
      total_pending: totalPending,
      collection_percentage: collectionPercentage,
      distribution: {
        full,
        partial,
        pending,
        exempt,
      },
    }
  }, [summary, attendees, hasPrice, eventPrice])

  const avgPaymentPercentage = useMemo(() => {
    if (!hasPrice || attendees.length === 0) return hasPrice ? 0 : 100
    const sumPercentages = attendees.reduce((sum, attendee) => {
      const status = attendee.paidStatus ?? attendee.paid_status ?? "PENDIENTE"
      if (status === "EXONERADO") return sum + 100
      const paid = Number(attendee.amountPaid ?? attendee.amount_paid ?? 0)
      const pct = eventPrice > 0 ? Math.min((paid / eventPrice) * 100, 100) : 0
      return sum + pct
    }, 0)
    return sumPercentages / attendees.length
  }, [attendees, hasPrice, eventPrice])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <p className="text-sm">Cargando reporte financiero...</p>
      </div>
    )
  }

  const safeCollectionPct = Math.min(
    Math.max(computedSummary.collection_percentage || 0, 0),
    100
  )
  const safeAvgPct = Math.min(Math.max(avgPaymentPercentage || 0, 0), 100)

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {/* Tarjeta Progreso de Recaudación */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Progreso de Recaudación
            </CardTitle>
            <CardDescription>Dinero recaudado vs esperado</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-center">
              <div className="relative w-40 h-40">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
                  <circle
                    cx="80"
                    cy="80"
                    r={CIRCLE_RADIUS}
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    className="text-muted"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r={CIRCLE_RADIUS}
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${CIRCLE_CIRCUMFERENCE}`}
                    strokeDashoffset={`${CIRCLE_CIRCUMFERENCE * (1 - safeCollectionPct / 100)}`}
                    className="text-primary transition-all duration-700"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold">
                    {Math.round(safeCollectionPct)}%
                  </span>
                  <span className="text-xs text-muted-foreground">Recaudado</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Recaudado:</span>
                <span className="font-semibold text-primary">
                  ${computedSummary.total_collected.toLocaleString("es-CO")}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Esperado:</span>
                <span className="font-semibold">
                  ${computedSummary.total_expected.toLocaleString("es-CO")}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t">
                <span className="text-sm text-muted-foreground">Pendiente:</span>
                <span className="font-semibold text-destructive">
                  ${computedSummary.total_pending.toLocaleString("es-CO")}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tarjeta Distribución de Pagos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5" />
              Distribución de Pagos
            </CardTitle>
            <CardDescription>Estado de pago de los asistentes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-center">
              <div className="relative w-40 h-40">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 160 160">
                  <circle
                    cx="80"
                    cy="80"
                    r={CIRCLE_RADIUS}
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    className="text-muted"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r={CIRCLE_RADIUS}
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${CIRCLE_CIRCUMFERENCE}`}
                    strokeDashoffset={`${CIRCLE_CIRCUMFERENCE * (1 - safeAvgPct / 100)}`}
                    className="text-chart-2 transition-all duration-700"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold">
                    {Math.round(safeAvgPct)}%
                  </span>
                  <span className="text-xs text-muted-foreground">Promedio</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-sm">Pago Completo</span>
                </div>
                <span className="font-semibold">
                  {computedSummary.distribution.full}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-chart-2" />
                  <span className="text-sm">Pago Parcial</span>
                </div>
                <span className="font-semibold">
                  {computedSummary.distribution.partial}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive" />
                  <span className="text-sm">Pendiente</span>
                </div>
                <span className="font-semibold">
                  {computedSummary.distribution.pending}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-muted-foreground/40" />
                  <span className="text-sm">Exonerado</span>
                </div>
                <span className="font-semibold">
                  {computedSummary.distribution.exempt}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabla Detalle de Pagos */}
      <Card>
        <CardHeader>
          <CardTitle>Detalle de Pagos</CardTitle>
          <CardDescription>
            Lista completa de pagos y comprobantes por asistente
          </CardDescription>
        </CardHeader>
        <CardContent>
          {attendees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground border rounded-lg">
              <DollarSign className="h-10 w-10 mb-2 opacity-40" />
              <p className="text-sm">No hay asistentes registrados para mostrar pagos.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asistente</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Monto Pagado</TableHead>
                    <TableHead>Porcentaje</TableHead>
                    <TableHead>Comprobante</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendees.map((attendee) => {
                    const paidStatus: PaymentStatus =
                      attendee.paidStatus ?? attendee.paid_status ?? "PENDIENTE"
                    const amountPaid = Number(
                      attendee.amountPaid ?? attendee.amount_paid ?? 0
                    )
                    const receiptUrl = attendee.receiptUrl ?? attendee.receipt_url
                    const percentage = !hasPrice
                      ? 100
                      : paidStatus === "EXONERADO"
                        ? 100
                        : eventPrice > 0
                          ? Math.min((amountPaid / eventPrice) * 100, 100)
                          : 0

                    return (
                      <TableRow key={attendee.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {attendee.member?.name || "Sin nombre"}
                            </span>
                            {attendee.member?.dni && (
                              <span className="text-xs text-muted-foreground">
                                {attendee.member.dni}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={
                              paymentBadgeVariant[paidStatus] || "secondary"
                            }
                          >
                            {paidStatus}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          ${amountPaid.toLocaleString("es-CO")}
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-2 min-w-[140px]">
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all"
                                style={{ width: `${Math.round(percentage)}%` }}
                              />
                            </div>
                            <span className="text-sm font-medium w-10 text-right">
                              {Math.round(percentage)}%
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          {receiptUrl ? (
                            <Button variant="ghost" size="sm" asChild>
                              <a
                                href={receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <FileText className="h-4 w-4 mr-1.5" />
                                Ver
                                <ExternalLink className="h-3 w-3 ml-1 opacity-70" />
                              </a>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Sin comprobante
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
