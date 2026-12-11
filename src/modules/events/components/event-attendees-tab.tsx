import { useState, useMemo } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Button } from "@/shared/components/ui/button"
import { Badge } from "@/shared/components/ui/badge"
import { Input } from "@/shared/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import {
  Search,
  Plus,
  QrCode,
  CheckCircle,
  DollarSign,
  Trash2,
  Users,
  Loader2,
} from "lucide-react"
import type {
  Attendee,
  AttendeeStatus,
  Event,
  PaymentStatus,
  RegisterAttendeeData,
} from "../types"
import { RegisterAttendeeDialog } from "./register-attendee-dialog"
import {
  RegisterPaymentDialog,
  type PaymentDialogType,
} from "./register-payment-dialog"

export interface EventAttendeesTabProps {
  event: Event
  attendees: Attendee[]
  sessionsCount: number
  loading: boolean
  canManage?: boolean
  onRegisterAttendee: (data: RegisterAttendeeData) => Promise<void>
  onDeleteAttendee: (attendanceId: string | number) => Promise<void>
  onRegisterPayment: (attendanceId: string | number, data: any) => Promise<void>
  onShowQR: (attendee: Attendee) => void
}

const statusBadgeVariant: Record<
  AttendeeStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  REGISTRADO: "secondary",
  CONFIRMADO: "default",
  ASISTIO: "default",
  AUSENTE: "destructive",
  CANCELADO: "destructive",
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

export function EventAttendeesTab({
  event,
  attendees,
  sessionsCount,
  loading,
  canManage = true,
  onRegisterAttendee,
  onDeleteAttendee,
  onRegisterPayment,
  onShowQR,
}: EventAttendeesTabProps) {
  const hasPrice = Boolean(event.hasPrice ?? event.has_price)

  const [searchQuery, setSearchQuery] = useState("")
  const [isRegisterDialogOpen, setIsRegisterDialogOpen] = useState(false)

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [selectedAttendeeForPayment, setSelectedAttendeeForPayment] =
    useState<Attendee | null>(null)
  const [paymentDefaultType, setPaymentDefaultType] =
    useState<PaymentDialogType>("COMPLETO")

  const [attendeeToDelete, setAttendeeToDelete] = useState<Attendee | null>(null)
  const [deleting, setDeleting] = useState(false)

  const existingMemberIds = useMemo(
    () =>
      attendees
        .map((a) => a.member?.id ?? a.memberId ?? a.member_id)
        .filter((id): id is string | number => id !== undefined && id !== null),
    [attendees]
  )

  const filteredAttendees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return attendees
    return attendees.filter((a) => {
      const name = (a.member?.name || "").toLowerCase()
      const dni = (a.member?.dni || "").toLowerCase()
      const cell = (a.member?.cell || "").toLowerCase()
      return name.includes(query) || dni.includes(query) || cell.includes(query)
    })
  }, [attendees, searchQuery])

  const openPaymentModal = (attendee: Attendee, defaultType: PaymentDialogType) => {
    setSelectedAttendeeForPayment(attendee)
    setPaymentDefaultType(defaultType)
    setPaymentDialogOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!attendeeToDelete) return
    try {
      setDeleting(true)
      await onDeleteAttendee(attendeeToDelete.id)
      setAttendeeToDelete(null)
    } catch {
      // Error ya manejado por interceptor/hook
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>Asistentes Registrados ({attendees.length})</CardTitle>
              <CardDescription>
                Gestiona las inscripciones, pagos y códigos QR de los asistentes al evento
              </CardDescription>
            </div>
            {canManage && (
              <Button onClick={() => setIsRegisterDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Registrar Asistente
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Buscador local */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, documento o celular..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm">Cargando asistentes...</p>
            </div>
          ) : filteredAttendees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground border rounded-lg">
              <Users className="h-12 w-12 mb-3 opacity-40" />
              <p className="font-medium text-foreground">
                {searchQuery.trim()
                  ? "No se encontraron asistentes"
                  : "Aún no hay asistentes registrados"}
              </p>
              <p className="text-sm mt-1">
                {searchQuery.trim()
                  ? "Intenta con otro término de búsqueda."
                  : "Registra el primer miembro para este evento."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asistente</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Pago</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Sesiones</TableHead>
                    <TableHead>QR</TableHead>
                    {canManage && <TableHead className="text-right">Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAttendees.map((attendee) => {
                    const paidStatus: PaymentStatus =
                      attendee.paidStatus ?? attendee.paid_status ?? "PENDIENTE"
                    const amountPaid = Number(
                      attendee.amountPaid ?? attendee.amount_paid ?? 0
                    )
                    const attendedSessions = (attendee.sessionAttendance || []).filter(
                      (s) => s.status === "ASISTIO"
                    ).length
                    const canPay =
                      hasPrice &&
                      paidStatus !== "COMPLETO" &&
                      paidStatus !== "EXONERADO"

                    return (
                      <TableRow key={attendee.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {attendee.member?.name || "Sin nombre"}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {attendee.member?.dni || "Sin documento"}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>{attendee.member?.cell || "—"}</TableCell>

                        <TableCell>
                          <Badge
                            variant={
                              statusBadgeVariant[attendee.status] || "secondary"
                            }
                          >
                            {attendee.status}
                          </Badge>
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
                          <span className="text-sm">
                            {attendedSessions}/{sessionsCount}
                          </span>
                        </TableCell>

                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onShowQR(attendee)}
                          >
                            <QrCode className="h-4 w-4 mr-1.5" />
                            Ver QR
                          </Button>
                        </TableCell>

                        {canManage && (
                          <TableCell className="text-right">
                            <div className="flex justify-end items-center gap-2">
                              {canPay && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      openPaymentModal(attendee, "COMPLETO")
                                    }
                                  >
                                    <CheckCircle className="h-4 w-4 mr-1.5" />
                                    Registrar Pago
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      openPaymentModal(attendee, "PARCIAL")
                                    }
                                  >
                                    <DollarSign className="h-4 w-4 mr-1.5" />
                                    Abono
                                  </Button>
                                </>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Eliminar inscripción"
                                onClick={() => setAttendeeToDelete(attendee)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal para registrar asistente */}
      <RegisterAttendeeDialog
        open={isRegisterDialogOpen}
        onOpenChange={setIsRegisterDialogOpen}
        event={event}
        existingMemberIds={existingMemberIds}
        onSubmit={onRegisterAttendee}
      />

      {/* Modal para registrar pago / abono / exoneración */}
      <RegisterPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        event={event}
        attendee={selectedAttendeeForPayment}
        defaultType={paymentDefaultType}
        onSubmit={onRegisterPayment}
      />

      {/* Confirmación de eliminación */}
      <AlertDialog
        open={Boolean(attendeeToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setAttendeeToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar inscripción?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará la inscripción de{" "}
              <span className="font-medium text-foreground">
                {attendeeToDelete?.member?.name}
              </span>{" "}
              de este evento. No podrás deshacer esta acción.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
