import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Heart,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Switch } from "@/shared/components/ui/switch"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { useTheme } from "@/shared/contexts/theme-provider"
import { Navigation } from "../../components/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { TurnstileWidget } from "../../components/turnstile-widget"
import {
  type BoldOnlineMethodName,
  type DonationIntentStatusResult,
  type DonorLookupResult,
  type ExecutePaymentResult,
  type PseBank,
  type PublicDonationsConfig,
  calculateFeePreview,
  collectDeviceFingerprint,
  publicDonationsService,
} from "../../services/public-donations.service"

const DOC_TYPES = [
  { value: "CC", short: "CC", label: "Cédula de Ciudadanía (CC)" },
  { value: "CE", short: "CE", label: "Cédula de Extranjería (CE)" },
  { value: "TI", short: "TI", label: "Tarjeta de Identidad (TI)" },
  { value: "PP", short: "PP", label: "Pasaporte (PP)" },
  { value: "PEP", short: "PEP", label: "PEP" },
  { value: "DNI", short: "DNI", label: "DNI" },
]

const DEFAULT_QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000]

const CARD_BRAND_FILES = {
  visa: "visa.svg",
  mastercard: "mastercard.svg",
  amex: "amex.svg",
  diners: "diners.png",
  codensa: "codensa.png",
} as const

type CardBrandKey = keyof typeof CARD_BRAND_FILES

function getCardBrandLogo(brand: CardBrandKey, isDark: boolean): string {
  return `https://checkout.bold.co/library/assets/payment-methods/${isDark ? "dark" : "light"}/${CARD_BRAND_FILES[brand]}`
}

function detectCardBrand(rawDigits: string): CardBrandKey | null {
  const digits = rawDigits.replace(/\D/g, "")
  if (!digits) return null
  if (/^590712/.test(digits)) return "codensa"
  if (/^4/.test(digits)) return "visa"
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) return "mastercard"
  if (/^3[47]/.test(digits)) return "amex"
  if (/^(30[0-5]|36|38|39)/.test(digits)) return "diners"
  return null
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 19)
  const brand = detectCardBrand(digits)
  if (brand === "amex") {
    const p1 = digits.slice(0, 4)
    const p2 = digits.slice(4, 10)
    const p3 = digits.slice(10, 15)
    return [p1, p2, p3].filter(Boolean).join(" ")
  }
  if (brand === "diners") {
    const p1 = digits.slice(0, 4)
    const p2 = digits.slice(4, 10)
    const p3 = digits.slice(10, 14)
    return [p1, p2, p3].filter(Boolean).join(" ")
  }
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
}

function formatExpiryInput(raw: string, prev: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 6)
  if (!digits) return ""
  let month = digits.slice(0, 2)
  if (month.length === 1 && Number(month) > 1) {
    month = `0${month}`
  } else if (month.length === 2) {
    const m = Number(month)
    if (m === 0) month = "01"
    else if (m > 12) month = "12"
  }
  const rest = digits.slice(2, 6)
  if (rest.length > 0) {
    return `${month}/${rest}`
  }
  // Si el usuario acabó de escribir los 2 dígitos del mes (y no está borrando), añade "/" automáticamente
  if (month.length === 2 && raw.length >= prev.length) {
    return `${month}/`
  }
  return month
}

function parseExpiry(expiry: string): { month: string; year: string } | null {
  const parts = expiry.split("/")
  if (parts.length !== 2) return null
  const month = parts[0].replace(/\D/g, "")
  let year = parts[1].replace(/\D/g, "")
  if (month.length !== 2) return null
  const m = Number(month)
  if (m < 1 || m > 12) return null
  if (year.length === 2) year = `20${year}`
  if (year.length !== 4) return null
  return { month, year }
}

function formatCOP(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value)
}

function formatNumberDots(digits: string): string {
  const clean = digits.replace(/\D/g, "")
  if (!clean) return ""
  return new Intl.NumberFormat("es-CO").format(Number(clean))
}

function BoldSliderWidget({ isDark }: { isDark: boolean }) {
  const hostRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    host.innerHTML = ""
    const script = document.createElement("script")
    script.src = `https://bold.co/library/ui-kit.js?type=slider&theme=${isDark ? "dark" : "light"}`
    script.async = true
    host.appendChild(script)

    return () => {
      host.innerHTML = ""
    }
  }, [isDark])

  return (
    <div className="rounded-xl bg-card/70 border border-border/60 px-4 py-3 shadow-xs overflow-hidden">
      <div ref={hostRef} className="w-full min-h-[36px] flex items-center justify-center" />
    </div>
  )
}

export function DonatePage() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const [searchParams, setSearchParams] = useSearchParams()
  const refFromUrl = searchParams.get("ref")

  const [config, setConfig] = useState<PublicDonationsConfig | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [configError, setConfigError] = useState<string | null>(null)

  // Estado de retorno / seguimiento de pago
  const [activeRef, setActiveRef] = useState<string | null>(refFromUrl)
  const [intentStatus, setIntentStatus] = useState<DonationIntentStatusResult | null>(null)
  const [qrResult, setQrResult] = useState<ExecutePaymentResult | null>(null)
  const [polling, setPolling] = useState(false)

  // Paso 1: Identificación del donante
  const [docType, setDocType] = useState("CC")
  const [docNumber, setDocNumber] = useState("")
  const [lookupLoading, setLookupLoading] = useState(false)
  const [lookupResult, setLookupResult] = useState<DonorLookupResult | null>(null)
  const [confirmedIdentity, setConfirmedIdentity] = useState(false)
  const [donorName, setDonorName] = useState("")
  const [donorPhone, setDonorPhone] = useState("")
  const [donorEmail, setDonorEmail] = useState("")
  const lastAutoLookupKeyRef = useRef<string>("")

  // Paso 2: Detalle del aporte y método Bold
  const [depositType, setDepositType] = useState("OFRENDA")
  const [amountInput, setAmountInput] = useState("20000")
  const [coverFee, setCoverFee] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState<BoldOnlineMethodName>("QR")
  const [consentAccepted, setConsentAccepted] = useState(false)

  // PSE
  const [pseBanks, setPseBanks] = useState<PseBank[]>([])
  const [loadingBanks, setLoadingBanks] = useState(false)
  const [selectedBankCode, setSelectedBankCode] = useState("")
  const [personType, setPersonType] = useState<"NATURAL_PERSON" | "LEGAL_PERSON">("NATURAL_PERSON")

  // Tarjeta (solo en memoria efímera del formulario)
  const [cardholderName, setCardholderName] = useState("")
  const [cardNumber, setCardNumber] = useState("")
  const [cardExpiry, setCardExpiry] = useState("")
  const [cvc, setCvc] = useState("")
  const [installments, setInstallments] = useState("1")

  // Turnstile
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)

  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    publicDonationsService
      .getConfig()
      .then((cfg) => {
        setConfig(cfg)
        if (cfg.deposit_types.length > 0) {
          setDepositType(cfg.deposit_types[0].value)
        }
        if (Array.isArray(cfg.suggested_amounts) && cfg.suggested_amounts.length > 0) {
          setAmountInput(String(cfg.suggested_amounts[0]))
        }
      })
      .catch(() => {
        setConfigError("No fue posible cargar la configuración de donaciones en este momento.")
      })
      .finally(() => setLoadingConfig(false))
  }, [])

  // Cargar bancos PSE cuando se elige PSE
  useEffect(() => {
    if (selectedMethod !== "PSE" || pseBanks.length > 0 || !config?.bold_configured) return
    setLoadingBanks(true)
    publicDonationsService
      .getPseBanks()
      .then((banks) => setPseBanks(banks))
      .catch(() => toast.error("No se pudo cargar la lista de bancos PSE."))
      .finally(() => setLoadingBanks(false))
  }, [selectedMethod, pseBanks.length, config?.bold_configured])

  // Polling de estado cuando hay referencia activa
  useEffect(() => {
    if (!activeRef) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null

    const poll = async () => {
      setPolling(true)
      try {
        const st = await publicDonationsService.getIntentStatus(activeRef, true)
        if (stopped) return
        setIntentStatus(st)
        if (["CREATED", "ACTIVE", "PROCESSING"].includes(st.status)) {
          timer = setTimeout(poll, 4000)
        }
      } catch {
        if (!stopped) {
          timer = setTimeout(poll, 6000)
        }
      } finally {
        if (!stopped) setPolling(false)
      }
    }

    void poll()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }, [activeRef])

  const selectedTypeConfig = useMemo(() => {
    if (!config) return null
    return (
      config.deposit_types.find((t) => t.value === depositType) ||
      config.deposit_types[0] ||
      null
    )
  }, [config, depositType])

  const effectiveMinAmount = selectedTypeConfig?.min_amount ?? config?.min_amount ?? 1000
  const effectiveMaxAmount = selectedTypeConfig?.max_amount ?? config?.max_amount ?? 10000000

  const numericAmount = useMemo(() => {
    const clean = amountInput.replace(/\D/g, "")
    return clean ? Number(clean) : 0
  }, [amountInput])

  const feePreview = useMemo(() => {
    if (!config) return { fee: 0, total: numericAmount, percent: 2.99, fixed: 900 }
    return calculateFeePreview(numericAmount, config.fee_config, selectedMethod, coverFee)
  }, [config, numericAmount, selectedMethod, coverFee])

  const detectedBrand = useMemo(() => detectCardBrand(cardNumber), [cardNumber])

  const performLookup = useCallback(
    async (silent = false) => {
      const cleanDoc = docNumber.replace(/[^a-zA-Z0-9-]/g, "").trim()
      if (cleanDoc.length < 4) {
        if (!silent) toast.error("Ingresa un número de documento válido.")
        return
      }
      if (config?.turnstile_enabled && !turnstileToken) {
        if (!silent) toast.error("Completa la verificación de seguridad primero.")
        return
      }

      const key = `${docType}:${cleanDoc}`
      lastAutoLookupKeyRef.current = key
      setLookupLoading(true)
      try {
        const res = await publicDonationsService.lookupDonor({
          doc_type: docType,
          doc_number: cleanDoc,
          turnstile_token: turnstileToken,
        })
        if (res.corrected_doc_type && res.corrected_doc_type !== docType) {
          setDocType(res.corrected_doc_type)
          lastAutoLookupKeyRef.current = `${res.corrected_doc_type}:${cleanDoc}`
          const label =
            DOC_TYPES.find((d) => d.value === res.corrected_doc_type)?.label ||
            res.corrected_doc_type
          toast.info(`Este número está registrado como ${label}. Ajustamos el tipo automáticamente.`)
        }
        setLookupResult(res)
        setConfirmedIdentity(!res.found)
        if (config?.turnstile_enabled) {
          setTurnstileToken(null)
          setTurnstileResetKey((k) => k + 1)
        }
      } catch (err: any) {
        if (!silent) {
          toast.error(err?.response?.data?.message || "Error al verificar el documento.")
        }
      } finally {
        setLookupLoading(false)
      }
    },
    [docType, docNumber, config?.turnstile_enabled, turnstileToken]
  )

  // Validación automática 1 segundo después de terminar de escribir el documento
  useEffect(() => {
    if (!config) return
    const cleanDoc = docNumber.replace(/[^a-zA-Z0-9-]/g, "").trim()
    if (cleanDoc.length < 6) return
    if (lookupResult || lookupLoading) return
    if (config.turnstile_enabled && !turnstileToken) return

    const key = `${docType}:${cleanDoc}`
    if (lastAutoLookupKeyRef.current === key) return

    const timer = setTimeout(() => {
      void performLookup(true)
    }, 1000)

    return () => clearTimeout(timer)
  }, [docType, docNumber, config, turnstileToken, lookupResult, lookupLoading, performLookup])

  const handleCopyBrebKey = async () => {
    if (!config?.breb_key_text) return
    try {
      await navigator.clipboard.writeText(config.breb_key_text)
      toast.success("Llave Bre-B copiada al portapapeles")
    } catch {
      toast.error("No se pudo copiar la llave")
    }
  }

  const resetFlow = () => {
    setActiveRef(null)
    setIntentStatus(null)
    setQrResult(null)
    setSearchParams({})
    setCardNumber("")
    setCardExpiry("")
    setCvc("")
  }

  const handlePay = async () => {
    if (!config) return
    if (!lookupResult) {
      toast.error("Primero verifica tu número de documento.")
      return
    }
    if (!confirmedIdentity) {
      toast.error("Confirma tu identidad antes de continuar.")
      return
    }
    if (!lookupResult.found && (!donorName.trim() || donorPhone.replace(/\D/g, "").length < 7)) {
      toast.error("Ingresa tu nombre completo y teléfono celular.")
      return
    }
    if (numericAmount < effectiveMinAmount || numericAmount > effectiveMaxAmount) {
      toast.error(
        `El monto debe estar entre ${formatCOP(effectiveMinAmount)} y ${formatCOP(effectiveMaxAmount)}.`
      )
      return
    }
    if (!consentAccepted) {
      toast.error("Debes aceptar la política de tratamiento de datos personales.")
      return
    }
    if (config.turnstile_enabled && !turnstileToken) {
      toast.error("Completa la verificación de seguridad para continuar.")
      return
    }

    if (selectedMethod === "PSE" && !selectedBankCode) {
      toast.error("Selecciona tu banco para pagar por PSE.")
      return
    }

    let parsedCardExpiry: { month: string; year: string } | null = null
    if (selectedMethod === "CREDIT_CARD") {
      parsedCardExpiry = parseExpiry(cardExpiry)
      if (
        cardNumber.replace(/\D/g, "").length < 13 ||
        !cardholderName.trim() ||
        !parsedCardExpiry ||
        cvc.trim().length < 3
      ) {
        toast.error("Verifica los datos de tu tarjeta (número, titular, vencimiento MM/AAAA y CVC).")
        return
      }
    }

    setSubmitting(true)
    const fp = collectDeviceFingerprint()

    try {
      const baseOrigin = window.location.origin
      const created = await publicDonationsService.createIntent({
        lookup_token: lookupResult.found ? lookupResult.lookup_token : null,
        doc_type: docType,
        doc_number: docNumber.trim(),
        donor_name: lookupResult.found ? undefined : donorName.trim(),
        donor_phone: lookupResult.found ? undefined : donorPhone.trim(),
        donor_email: donorEmail.trim() || undefined,
        deposit_type: depositType,
        payment_method: selectedMethod,
        amount_base: numericAmount,
        cover_fee: coverFee,
        consent: true,
        policy_version: config.consent_version,
        callback_url: `${baseOrigin}/donar`,
        turnstile_token: turnstileToken,
        device_fingerprint: fp,
      })

      let paymentMethodPayload: Parameters<typeof publicDonationsService.executePayment>[1]["payment_method"]

      if (selectedMethod === "QR") {
        paymentMethodPayload = { name: "QR", qr_format: "BOLD_BASE64" }
      } else if (selectedMethod === "PSE") {
        const bank = pseBanks.find((b) => String(b.bank_code) === String(selectedBankCode))
        paymentMethodPayload = {
          name: "PSE",
          bank_code: selectedBankCode,
          bank_name: bank?.bank_name || "Banco PSE",
        }
      } else if (selectedMethod === "BOTON_BANCOLOMBIA") {
        paymentMethodPayload = { name: "BOTON_BANCOLOMBIA" }
      } else if (selectedMethod === "NEQUI") {
        paymentMethodPayload = { name: "NEQUI" }
      } else {
        paymentMethodPayload = {
          name: "CREDIT_CARD",
          card_number: cardNumber.replace(/\D/g, ""),
          cardholder_name: cardholderName.trim(),
          expiration_month: parsedCardExpiry!.month,
          expiration_year: parsedCardExpiry!.year,
          installments: Number(installments || 1),
          cvc: cvc.trim(),
        }
      }

      const attempt = await publicDonationsService.executePayment(created.reference, {
        payment_method: paymentMethodPayload,
        payer_email: donorEmail.trim() || undefined,
        person_type: personType,
        device_fingerprint: fp,
      })

      // Limpiar datos sensibles de tarjeta de memoria de inmediato
      setCardNumber("")
      setCardExpiry("")
      setCvc("")

      if (attempt.next_actions?.redirect_url) {
        window.location.href = attempt.next_actions.redirect_url
        return
      }

      setQrResult(attempt)
      setActiveRef(created.reference)
      setSearchParams({ ref: created.reference })
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No fue posible procesar tu donación.")
      if (config.turnstile_enabled) {
        setTurnstileToken(null)
        setTurnstileResetKey((k) => k + 1)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>Cargando portal de donaciones...</span>
        </div>
      </div>
    )
  }

  if (configError || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Portal no disponible</CardTitle>
            <CardDescription>{configError || "Error inesperado."}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to="/">Volver al inicio</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const whatsappHref = config.whatsapp_number
    ? `https://wa.me/${config.whatsapp_number}?text=${encodeURIComponent(
        "Hola SARA, acabo de realizar un aporte por Bre-B y quiero enviar mi comprobante."
      )}`
    : null

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Navigation solid />

      <div className="pt-20 flex-1 flex flex-col lg:flex-row">
      {/* PANEL IZQUIERDO (Escritorio) — Compacto sin scroll */}
      <aside className="hidden lg:flex lg:w-5/12 xl:w-1/2 lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] bg-linear-to-br from-primary/15 via-primary/5 to-background border-r border-border/60 p-8 xl:p-10 flex-col justify-between overflow-hidden">
        {/* Cuerpo: Mensaje, versículo bíblico y carrusel oficial de Bold */}
        <div className="space-y-4 my-auto">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
              <Heart className="h-3.5 w-3.5" />
              Diezmos y Ofrendas
            </div>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
              Tu generosidad transforma vidas
            </h1>
            <p className="text-muted-foreground text-sm xl:text-base leading-relaxed">
              Cada diezmo y ofrenda fortalece la obra de Dios en nuestra iglesia, las familias y la comunidad.
            </p>
          </div>

          {/* Tarjeta de Versículo Bíblico */}
          <Card className="bg-card/80 backdrop-blur-sm border-primary/25 shadow-sm">
            <CardContent className="p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wider">
                <BookOpen className="h-4 w-4" />
                Palabra de Dios
              </div>
              <blockquote className="text-base xl:text-lg italic leading-relaxed text-foreground">
                “Cada uno dé como propuso en su corazón: no con tristeza, ni por necesidad, porque Dios ama al dador alegre.”
              </blockquote>
              <p className="text-xs xl:text-sm font-semibold text-primary">— 2 Corintios 9:7 (RVR1960)</p>
              <div className="pt-2.5 border-t border-border/60 text-xs text-muted-foreground leading-relaxed">
                “Traed todos los diezmos al alfolí y haya alimento en mi casa; y probadme ahora en esto, dice Jehová de los ejércitos…” — <span className="font-medium text-foreground/80">Malaquías 3:10</span>
              </div>
            </CardContent>
          </Card>

          {/* Elemento gráfico oficial de Bold (Carrusel Horizontal Light / Dark) */}
          <BoldSliderWidget isDark={isDark} />
        </div>

        {/* Footer izquierdo */}
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-4">
          <div>
            <p>© {new Date().getFullYear()} Iglesia Vida y Esperanza</p>
            <p>Todos los derechos reservados</p>
          </div>
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <Link to="/">
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al inicio
            </Link>
          </Button>
        </div>
      </aside>

      {/* PANEL DERECHO — Formulario de Donación */}
      <main className="flex-1 flex flex-col justify-start lg:justify-center px-4 sm:px-8 lg:px-10 xl:px-14 py-5 lg:py-6">
        <div className="w-full max-w-xl mx-auto space-y-3.5">
          {/* Título compacto en móvil */}
          <div className="lg:hidden text-center space-y-1.5 pt-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
              <Heart className="h-3.5 w-3.5" />
              Diezmos y Ofrendas
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Tu generosidad transforma vidas</h1>
          </div>

          {/* Banner Sandbox si aplica */}
          {config.bold_sandbox && (
            <div className="flex items-center justify-between rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/60 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
              <span className="font-medium">Ambiente de pruebas (Sandbox Bold)</span>
              <span>Sin cobros reales</span>
            </div>
          )}

          {/* Pantalla de seguimiento / resultado si hay activeRef */}
          {activeRef ? (
            <Card className="border-2 shadow-sm">
              <CardHeader className="text-center">
                {intentStatus?.status === "PAID" ? (
                  <CheckCircle2 className="h-12 w-12 text-primary mx-auto mb-2" />
                ) : intentStatus?.status === "FAILED" || intentStatus?.status === "EXPIRED" ? (
                  <XCircle className="h-12 w-12 text-destructive mx-auto mb-2" />
                ) : (
                  <Clock className="h-12 w-12 text-primary mx-auto mb-2 animate-pulse" />
                )}

                <CardTitle>
                  {intentStatus?.status === "PAID"
                    ? "¡Gracias! Tu aporte fue confirmado"
                    : intentStatus?.status === "FAILED"
                      ? "El pago no pudo completarse"
                      : intentStatus?.status === "EXPIRED"
                        ? "La intención de pago expiró"
                        : qrResult?.next_actions?.qr_payload
                          ? "Escanea el código QR Bre-B para pagar"
                          : "Verificando tu pago..."}
                </CardTitle>
                <CardDescription>
                  Referencia: <span className="font-mono font-medium">{activeRef}</span>
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                {qrResult?.next_actions?.qr_payload &&
                  intentStatus?.status !== "PAID" &&
                  intentStatus?.status !== "FAILED" &&
                  intentStatus?.status !== "EXPIRED" && (
                    <div className="flex flex-col items-center gap-3 p-4 rounded-xl bg-white border">
                      <img
                        src={`data:image/png;base64,${qrResult.next_actions.qr_payload}`}
                        alt="Código QR Bre-B Bold"
                        className="w-60 h-60 object-contain"
                      />
                      <p className="text-xs text-center text-slate-600 max-w-xs">
                        Abre la app de tu banco o billetera compatible con Bre-B, escanea este QR y confirma el pago. Esta pantalla se actualizará automáticamente.
                      </p>
                    </div>
                  )}

                {intentStatus && (
                  <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tipo de aporte</span>
                      <span className="font-medium">{intentStatus.deposit_type.replace(/_/g, " ")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Valor del aporte</span>
                      <span className="font-medium">{formatCOP(intentStatus.amount_base)}</span>
                    </div>
                    {intentStatus.cover_fee && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Total pagado</span>
                        <span className="font-medium">{formatCOP(intentStatus.amount_charged)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Estado</span>
                      <span className="font-semibold text-primary">{intentStatus.status}</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 justify-center">
                  {["CREATED", "ACTIVE", "PROCESSING"].includes(intentStatus?.status || "PROCESSING") ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={polling}
                      onClick={() => {
                        setPolling(true)
                        publicDonationsService
                          .getIntentStatus(activeRef, true)
                          .then(setIntentStatus)
                          .catch(() => {})
                          .finally(() => setPolling(false))
                      }}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${polling ? "animate-spin" : ""}`} />
                      {polling ? "Verificando..." : "Verificar ahora"}
                    </Button>
                  ) : (
                    <Button onClick={resetFlow} variant="default">
                      Finalizar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue={config.enabled && config.bold_configured ? "online" : "breb"} className="w-full">
              <TabsList className="grid w-full grid-cols-2 h-11">
                <TabsTrigger value="online" disabled={!config.enabled || !config.bold_configured}>
                  <CreditCard className="h-4 w-4 mr-2" />
                  Pagar en línea
                </TabsTrigger>
                <TabsTrigger value="breb">
                  <QrCode className="h-4 w-4 mr-2" />
                  QR / Llave Bre-B ($0)
                </TabsTrigger>
              </TabsList>

              {/* PESTAÑA 1: PASARELA BOLD ONLINE */}
              <TabsContent value="online" className="mt-4">
                <Card className="shadow-sm border-border/80">
                  <CardHeader className="pb-4">
                    <CardTitle className="text-xl">Realiza tu aporte en línea</CardTitle>
                    <CardDescription>
                      Elige tu método favorito y tu aporte quedará registrado automáticamente.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* PASO 1: IDENTIFICACIÓN */}
                    <div className="space-y-3">
                      <Label className="text-sm font-semibold">1. Identificación</Label>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <Select
                          value={docType}
                          onValueChange={(v) => {
                            setDocType(v)
                            setLookupResult(null)
                            setConfirmedIdentity(false)
                            lastAutoLookupKeyRef.current = ""
                          }}
                        >
                          <SelectTrigger className="w-full sm:w-[110px] shrink-0">
                            <SelectValue placeholder="Tipo">
                              {DOC_TYPES.find((d) => d.value === docType)?.short || docType}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {DOC_TYPES.map((d) => (
                              <SelectItem key={d.value} value={d.value}>
                                {d.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div className="flex flex-1 min-w-0 items-center gap-2">
                          <Input
                            className="flex-1 min-w-0"
                            placeholder="Número de documento"
                            inputMode="numeric"
                            value={docNumber}
                            onChange={(e) => {
                              setDocNumber(e.target.value)
                              setLookupResult(null)
                              setConfirmedIdentity(false)
                              lastAutoLookupKeyRef.current = ""
                            }}
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant={lookupResult ? "default" : "secondary"}
                            className="shrink-0"
                            title="Verificar documento"
                            aria-label="Verificar documento"
                            onClick={() => void performLookup(false)}
                            disabled={lookupLoading || docNumber.trim().length < 4}
                          >
                            {lookupLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>

                      {config.turnstile_enabled && !lookupResult && (
                        <TurnstileWidget
                          siteKey={config.turnstile_site_key}
                          onToken={setTurnstileToken}
                          resetKey={turnstileResetKey}
                        />
                      )}

                      {/* Confirmación de identidad clara */}
                      {lookupResult?.found && !confirmedIdentity && (
                        <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 text-sm">
                            <p className="font-semibold">
                              Hola <span className="text-primary">{lookupResult.masked_name}</span>, ¿eres tú?
                            </p>
                            {lookupResult.phone_last4 && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
                                Teléfono terminado en <span className="font-semibold text-foreground">{lookupResult.phone_last4}</span>
                              </p>
                            )}
                            {lookupResult.masked_email && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                                Correo: <span className="font-medium text-foreground">{lookupResult.masked_email}</span>
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <Button size="sm" onClick={() => setConfirmedIdentity(true)}>
                              Sí, soy yo
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setLookupResult({ ...lookupResult, found: false, has_email: false, masked_email: null })
                                setConfirmedIdentity(true)
                              }}
                            >
                              No soy yo
                            </Button>
                          </div>
                        </div>
                      )}

                      {lookupResult?.found && confirmedIdentity && (
                        <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-sm flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-primary font-medium">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>Identidad confirmada: {lookupResult.masked_name}</span>
                          </div>
                          {lookupResult.phone_last4 && (
                            <span className="text-xs text-muted-foreground">Tel. •••{lookupResult.phone_last4}</span>
                          )}
                        </div>
                      )}

                      {/* Datos de nuevo visitante si no existe */}
                      {lookupResult && !lookupResult.found && confirmedIdentity && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="space-y-1.5">
                            <Label htmlFor="donorName">Nombre completo *</Label>
                            <Input
                              id="donorName"
                              placeholder="Ej. María Gómez"
                              value={donorName}
                              onChange={(e) => setDonorName(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="donorPhone">Celular (10 dígitos) *</Label>
                            <Input
                              id="donorPhone"
                              inputMode="numeric"
                              placeholder="3001234567"
                              value={donorPhone}
                              onChange={(e) => setDonorPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            />
                          </div>
                        </div>
                      )}

                      {confirmedIdentity && (
                        <div className="space-y-1.5">
                          <Label htmlFor="donorEmail" className="text-xs text-muted-foreground">
                            {lookupResult?.has_email
                              ? `Correo para comprobante (usaremos ${lookupResult.masked_email}, opcional cambiarlo)`
                              : "Correo electrónico (opcional, para recibir comprobante)"}
                          </Label>
                          <Input
                            id="donorEmail"
                            type="email"
                            placeholder={lookupResult?.masked_email || "tu@correo.com"}
                            value={donorEmail}
                            onChange={(e) => setDonorEmail(e.target.value)}
                          />
                        </div>
                      )}
                    </div>

                    {/* PASO 2 Y 3: SIEMPRE VISIBLES, DESHABILITADOS HASTA VALIDAR IDENTIDAD */}
                    <fieldset
                      disabled={!confirmedIdentity}
                      className={`space-y-6 transition-opacity duration-200 ${
                        !confirmedIdentity ? "opacity-55 pointer-events-none select-none" : "opacity-100"
                      }`}
                    >
                      <div className="space-y-3 border-t pt-5">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-sm font-semibold">2. Tipo de aporte y monto</Label>
                          {!confirmedIdentity && (
                            <span className="text-[11px] text-muted-foreground">
                              Verifica tu documento para habilitar
                            </span>
                          )}
                        </div>

                          <div className={`grid gap-2 ${config.deposit_types.length <= 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
                            {config.deposit_types.map((t) => (
                              <Button
                                key={t.value}
                                type="button"
                                variant={depositType === t.value ? "default" : "outline"}
                                className="h-10 font-medium"
                                onClick={() => setDepositType(t.value)}
                              >
                                {t.label}
                              </Button>
                            ))}
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Aportes sugeridos</Label>
                            <div className="flex flex-wrap gap-2">
                              {(config.suggested_amounts && config.suggested_amounts.length > 0
                                ? config.suggested_amounts
                                : DEFAULT_QUICK_AMOUNTS
                              )
                                .filter((amt) => amt >= effectiveMinAmount && amt <= effectiveMaxAmount)
                                .map((amt) => (
                                  <Button
                                    key={amt}
                                    type="button"
                                    size="sm"
                                    variant={numericAmount === amt ? "default" : "outline"}
                                    className="text-xs font-semibold"
                                    onClick={() => setAmountInput(String(amt))}
                                  >
                                    {formatCOP(amt)}
                                  </Button>
                                ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <Label htmlFor="amountInput">Monto a aportar (COP)</Label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground">
                                $
                              </span>
                              <Input
                                id="amountInput"
                                inputMode="numeric"
                                className="pl-8 text-lg font-semibold h-12"
                                value={formatNumberDots(amountInput)}
                                onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ""))}
                                placeholder="20.000"
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Mínimo {formatCOP(effectiveMinAmount)} — Máximo {formatCOP(effectiveMaxAmount)}
                            </p>
                          </div>
                        </div>

                        {/* PASO 3: MÉTODO DE PAGO CON LOGOS OFICIALES */}
                        <div className="space-y-3 border-t pt-5">
                          <Label className="text-sm font-semibold">3. Método de pago</Label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {/* QR Bre-B */}
                            <button
                              type="button"
                              onClick={() => setSelectedMethod("QR")}
                              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 min-h-[92px] ${
                                selectedMethod === "QR"
                                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              <div className="h-9 flex items-center">
                                <img
                                  src="/images/logos_pasarela/breb/logo-bre-b.svg"
                                  alt="Bre-B"
                                  className="h-7 w-auto object-contain"
                                />
                              </div>
                              <div className="text-xs text-muted-foreground leading-tight">
                                Escanea desde tu banco
                              </div>
                            </button>

                            {/* PSE */}
                            <button
                              type="button"
                              onClick={() => setSelectedMethod("PSE")}
                              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 min-h-[92px] ${
                                selectedMethod === "PSE"
                                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              <div className="h-9 flex items-center">
                                <img
                                  src="/images/logos_pasarela/pse/pse-seeklogo.png"
                                  alt="PSE"
                                  className="h-9 w-auto object-contain"
                                />
                              </div>
                              <div className="text-xs text-muted-foreground leading-tight">
                                Débito desde tu banco
                              </div>
                            </button>

                            {/* Nequi */}
                            <button
                              type="button"
                              onClick={() => setSelectedMethod("NEQUI")}
                              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 min-h-[92px] ${
                                selectedMethod === "NEQUI"
                                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              <div className="h-9 flex items-center">
                                <img
                                  src="/images/logos_pasarela/nequi/nequi.svg"
                                  alt="Nequi"
                                  className="h-7 w-auto object-contain dark:brightness-0 dark:invert"
                                />
                              </div>
                              <div className="text-xs text-muted-foreground leading-tight">
                                Notificación al celular
                              </div>
                            </button>

                            {/* Botón Bancolombia */}
                            <button
                              type="button"
                              onClick={() => setSelectedMethod("BOTON_BANCOLOMBIA")}
                              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 min-h-[92px] ${
                                selectedMethod === "BOTON_BANCOLOMBIA"
                                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              <div className="h-9 flex items-center overflow-hidden">
                                <img
                                  src="/images/logos_pasarela/bancolombia/bancolombia-com-brandmark.svg"
                                  alt="Bancolombia"
                                  className="h-9 w-auto max-w-full object-contain object-left scale-115 origin-left dark:brightness-0 dark:invert"
                                />
                              </div>
                              <div className="text-xs text-muted-foreground leading-tight">
                                Botón Bancolombia
                              </div>
                            </button>

                            {/* Tarjeta con logos aceptados sin fondo blanco ni padding */}
                            <button
                              type="button"
                              onClick={() => setSelectedMethod("CREDIT_CARD")}
                              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 col-span-2 min-h-[92px] ${
                                selectedMethod === "CREDIT_CARD"
                                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                                  : "border-border hover:bg-muted/50"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <CreditCard
                                  className={`h-7 w-7 shrink-0 ${
                                    selectedMethod === "CREDIT_CARD" ? "text-primary" : "text-foreground/80"
                                  }`}
                                />
                                <span className="text-base font-semibold">Tarjeta</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                {(Object.keys(CARD_BRAND_FILES) as CardBrandKey[]).map((brand) => (
                                  <img
                                    key={brand}
                                    src={getCardBrandLogo(brand, isDark)}
                                    alt={brand}
                                    className={`${brand === "codensa" ? "h-4" : "h-5"} w-auto object-contain`}
                                  />
                                ))}
                              </div>
                            </button>
                          </div>

                          {/* Campos específicos PSE */}
                          {selectedMethod === "PSE" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-muted/40 border">
                              <div className="space-y-1.5">
                                <Label>Banco PSE *</Label>
                                <Select value={selectedBankCode} onValueChange={setSelectedBankCode}>
                                  <SelectTrigger className="w-full">
                                    <SelectValue
                                      placeholder={loadingBanks ? "Cargando bancos..." : "Selecciona tu banco"}
                                    />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {pseBanks.map((b) => (
                                      <SelectItem key={b.bank_code} value={String(b.bank_code)}>
                                        {b.bank_name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1.5">
                                <Label>Tipo de persona</Label>
                                <Select
                                  value={personType}
                                  onValueChange={(v) => setPersonType(v as "NATURAL_PERSON" | "LEGAL_PERSON")}
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="NATURAL_PERSON">Persona Natural</SelectItem>
                                    <SelectItem value="LEGAL_PERSON">Persona Jurídica</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}

                          {/* Campos específicos Tarjeta — UX moderna con logo dinámico y formato automático */}
                          {selectedMethod === "CREDIT_CARD" && (
                            <div className="space-y-4 p-4 rounded-xl bg-muted/40 border">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                                  <Lock className="h-3.5 w-3.5 text-primary" />
                                  Datos de la tarjeta
                                </span>
                                <div className="flex items-center gap-2">
                                  {(Object.keys(CARD_BRAND_FILES) as CardBrandKey[]).map((brand) => (
                                    <img
                                      key={brand}
                                      src={getCardBrandLogo(brand, isDark)}
                                      alt={brand}
                                      className={`${brand === "codensa" ? "h-3.5" : "h-4"} w-auto object-contain transition-opacity ${
                                        detectedBrand && detectedBrand !== brand ? "opacity-25" : "opacity-100"
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <Label htmlFor="cardNumber">Número de tarjeta *</Label>
                                <div className="relative">
                                  <Input
                                    id="cardNumber"
                                    inputMode="numeric"
                                    autoComplete="cc-number"
                                    placeholder="0000 0000 0000 0000"
                                    className="pr-14 font-mono tracking-wider text-base h-11"
                                    value={cardNumber}
                                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                                  />
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                    {detectedBrand ? (
                                      <img
                                        src={getCardBrandLogo(detectedBrand, isDark)}
                                        alt={detectedBrand}
                                        className="h-5 w-auto object-contain"
                                      />
                                    ) : (
                                      <CreditCard className="h-5 w-5 text-muted-foreground/60" />
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <Label htmlFor="cardholderName">Nombre del titular *</Label>
                                <Input
                                  id="cardholderName"
                                  autoComplete="cc-name"
                                  placeholder="Como aparece en la tarjeta"
                                  value={cardholderName}
                                  onChange={(e) => setCardholderName(e.target.value)}
                                />
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1.5">
                                  <Label htmlFor="cardExpiry">Vencimiento *</Label>
                                  <Input
                                    id="cardExpiry"
                                    inputMode="numeric"
                                    autoComplete="cc-exp"
                                    placeholder="MM/AAAA"
                                    maxLength={7}
                                    className="font-mono"
                                    value={cardExpiry}
                                    onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value, cardExpiry))}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label htmlFor="cardCvc">CVC *</Label>
                                  <Input
                                    id="cardCvc"
                                    type="password"
                                    inputMode="numeric"
                                    autoComplete="cc-csc"
                                    placeholder={detectedBrand === "amex" ? "1234" : "123"}
                                    maxLength={4}
                                    className="font-mono"
                                    value={cvc}
                                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label htmlFor="cardInstallments">Cuotas</Label>
                                  <Select value={installments} onValueChange={setInstallments}>
                                    <SelectTrigger id="cardInstallments" className="w-full">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {[1, 2, 3, 6, 12, 18, 24, 36].map((q) => (
                                        <SelectItem key={q} value={String(q)}>
                                          {q === 1 ? "1 cuota" : `${q} cuotas`}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Switch cubrir costo de transacción */}
                          <div className="rounded-xl border p-4 space-y-2.5 bg-card">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-medium">Cubrir costo de transacción</p>
                                <p className="text-xs text-muted-foreground">
                                  Ayúdanos a cubrir el costo de la transacción para que la iglesia reciba el 100% de tu aporte.
                                </p>
                              </div>
                              <Switch checked={coverFee} onCheckedChange={setCoverFee} />
                            </div>

                            <div className="pt-2.5 border-t text-sm space-y-1">
                              <div className="flex justify-between text-muted-foreground">
                                <span>Tu aporte</span>
                                <span>{formatCOP(numericAmount)}</span>
                              </div>
                              {coverFee && (
                                <div className="flex justify-between text-muted-foreground">
                                  <span>Costo de transacción</span>
                                  <span>+ {formatCOP(feePreview.fee)}</span>
                                </div>
                              )}
                              <div className="flex justify-between font-semibold text-base pt-1">
                                <span>Total a pagar</span>
                                <span className="text-primary">{formatCOP(feePreview.total)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Consentimiento obligatorio */}
                          <div className="flex items-start gap-2.5 pt-1">
                            <Checkbox
                              id="consent"
                              checked={consentAccepted}
                              onCheckedChange={(v) => setConsentAccepted(v === true)}
                            />
                            <label htmlFor="consent" className="text-xs leading-relaxed text-muted-foreground cursor-pointer">
                              {config.consent_text}{" "}
                              <Link
                                to={config.privacy_policy_url || "/privacy-policy"}
                                target="_blank"
                                className="text-primary underline font-medium"
                              >
                                Ver política de privacidad
                              </Link>
                              .
                            </label>
                          </div>

                          {config.turnstile_enabled && confirmedIdentity && (
                            <TurnstileWidget
                              siteKey={config.turnstile_site_key}
                              onToken={setTurnstileToken}
                              resetKey={turnstileResetKey}
                            />
                          )}

                          <Button
                            className="w-full h-12 text-base font-semibold shadow-sm"
                            disabled={
                              !confirmedIdentity ||
                              submitting ||
                              !consentAccepted ||
                              numericAmount < effectiveMinAmount ||
                              numericAmount > effectiveMaxAmount
                            }
                            onClick={handlePay}
                          >
                            {submitting ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Procesando pago...
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-4 w-4 mr-2" />
                                Enviar {formatCOP(feePreview.total)}
                              </>
                            )}
                          </Button>
                        </div>
                    </fieldset>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* PESTAÑA 2: TRANSFERENCIA GRATIS BRE-B */}
              <TabsContent value="breb" className="mt-3">
                <Card className="shadow-sm border-border/80">
                  <CardHeader className="pb-3 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">Transferencia gratis Bre-B</CardTitle>
                        <CardDescription className="text-xs">
                          $0 de comisión. Envía tu comprobante a SARA por WhatsApp al finalizar.
                        </CardDescription>
                      </div>
                      <img
                        src="/images/logos_pasarela/breb/logo-bre-b.svg"
                        alt="Bre-B"
                        className="h-6 w-auto object-contain shrink-0"
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pb-4">
                    {config.breb_qr_url && (
                      <div className="overflow-hidden rounded-xl bg-white border">
                        <img
                          src={config.breb_qr_url}
                          alt="Código QR Bre-B Oficial"
                          className="w-full max-h-56 object-contain block"
                        />
                      </div>
                    )}

                    {config.breb_key_text && (
                      <div className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 bg-muted/40">
                        <div className="min-w-0">
                          <p className="text-[11px] text-muted-foreground leading-tight">Llave Bre-B oficial</p>
                          <p className="font-mono font-semibold text-sm truncate">{config.breb_key_text}</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={handleCopyBrebKey} className="shrink-0 h-8">
                          <Copy className="h-3.5 w-3.5 mr-1.5" />
                          Copiar
                        </Button>
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {config.breb_instructions}
                    </p>

                    {whatsappHref && (
                      <Button asChild className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white">
                        <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Enviar comprobante a SARA por WhatsApp
                        </a>
                      </Button>
                    )}

                    <p className="text-[11px] text-center text-muted-foreground">
                      Los comprobantes enviados por WhatsApp quedan en revisión por tesorería para su registro en tu historial.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </main>
      </div>
    </div>
  )
}
