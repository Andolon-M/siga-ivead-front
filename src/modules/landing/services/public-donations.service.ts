import { axiosInstance, API_ENDPOINTS, type ApiResponse } from "@/shared/api"

export interface DonationsFeeMethodRate {
  percent: number
  fixed: number
}

export interface DonationsFeeConfig {
  default_percent: number
  default_fixed: number
  methods: Record<string, DonationsFeeMethodRate>
}

export interface PublicDonationTypeItem {
  value: string
  label: string
  min_amount: number
  max_mode: "BANK_MAX" | "CUSTOM"
  max_amount: number
}

export interface PublicDonationsConfig {
  enabled: boolean
  bold_configured: boolean
  bold_sandbox: boolean
  turnstile_enabled: boolean
  turnstile_site_key: string | null
  min_amount: number
  max_amount: number
  deposit_types: PublicDonationTypeItem[]
  suggested_amounts?: number[]
  fee_config: DonationsFeeConfig
  consent_text: string
  consent_version: string
  privacy_policy_url: string
  breb_key_text: string
  breb_qr_url: string | null
  breb_instructions: string
  whatsapp_number: string | null
}

export interface DonorLookupResult {
  found: boolean
  masked_name: string | null
  masked_phone: string | null
  phone_last4: string | null
  masked_email: string | null
  has_email: boolean
  corrected_doc_type?: string | null
  lookup_token: string
}

export interface PseBank {
  bank_code: string
  bank_name: string
}

export interface CreateDonationIntentPayload {
  lookup_token?: string | null
  doc_type: string
  doc_number: string
  donor_name?: string
  donor_phone?: string
  donor_email?: string
  deposit_type: string
  payment_method: BoldOnlineMethodName
  amount_base: number
  cover_fee: boolean
  consent: boolean
  policy_version: string
  callback_url: string
  turnstile_token?: string | null
  device_fingerprint: DeviceFingerprintPayload
}

export interface DonationIntentCreated {
  reference: string
  amount_base: number
  fee_estimated: number
  amount_charged: number
  deposit_type: string
  status: string
  expires_at: string
}

export type BoldOnlineMethodName =
  | "QR"
  | "PSE"
  | "NEQUI"
  | "BOTON_BANCOLOMBIA"
  | "CREDIT_CARD"

export interface ExecutePaymentPayload {
  payment_method:
    | { name: "QR"; qr_format?: "BOLD_BASE64" | "PLAIN_BASE64" | "TEXT" }
    | { name: "PSE"; bank_code: string; bank_name: string }
    | { name: "BOTON_BANCOLOMBIA" }
    | { name: "NEQUI" }
    | {
        name: "CREDIT_CARD"
        card_number: string
        cardholder_name: string
        expiration_month: string
        expiration_year: string
        installments: number
        cvc: string
      }
  payer_email?: string
  person_type?: "NATURAL_PERSON" | "LEGAL_PERSON"
  device_fingerprint: DeviceFingerprintPayload
}

export interface ExecutePaymentResult {
  reference: string
  transaction_id: string
  status: string
  bold_status?: string
  next_actions?: {
    redirect_url?: string
    redirect_method?: string
    qr_payload?: string
    expires_at?: string
  } | null
}

export interface DonationIntentStatusResult {
  reference: string
  status: "CREATED" | "ACTIVE" | "PROCESSING" | "PAID" | "FAILED" | "EXPIRED" | "MISMATCH" | "VOIDED" | string
  bold_status?: string | null
  deposit_type: string
  payment_method?: string | null
  amount_base: number
  fee_estimated: number
  amount_charged: number
  cover_fee: boolean
  paid_at?: string | null
  expires_at: string
}

export interface DeviceFingerprintPayload {
  device_type: "DESKTOP" | "MOBILE"
  os: string
  browser: string
  user_agent: string
  java_enabled: boolean
  language: string
  color_depth: number
  screen_height: number
  screen_width: number
  time_zone_offset: number
  platform: string
}

export function collectDeviceFingerprint(): DeviceFingerprintPayload {
  const ua = navigator.userAgent || "Mozilla/5.0"
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua)
  let os = "Unknown"
  if (/Windows/i.test(ua)) os = "Windows"
  else if (/Android/i.test(ua)) os = "Android"
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS"
  else if (/Mac OS/i.test(ua)) os = "macOS"
  else if (/Linux/i.test(ua)) os = "Linux"

  let browser = "Browser"
  if (/Edg\//i.test(ua)) browser = "Edge"
  else if (/Chrome\//i.test(ua)) browser = "Chrome"
  else if (/Firefox\//i.test(ua)) browser = "Firefox"
  else if (/Safari\//i.test(ua)) browser = "Safari"

  return {
    device_type: isMobile ? "MOBILE" : "DESKTOP",
    os,
    browser,
    user_agent: ua,
    java_enabled: false,
    language: navigator.language || "es-CO",
    color_depth: window.screen?.colorDepth || 24,
    screen_height: window.screen?.height || 1080,
    screen_width: window.screen?.width || 1920,
    time_zone_offset: new Date().getTimezoneOffset(),
    platform: navigator.platform || os,
  }
}

export function calculateFeePreview(
  amountBase: number,
  feeConfig: DonationsFeeConfig,
  methodName: BoldOnlineMethodName,
  coverFee: boolean
): { fee: number; total: number; percent: number; fixed: number } {
  const key =
    methodName === "QR"
      ? "PAY_BY_QR_BOLD"
      : methodName === "CREDIT_CARD"
        ? "CARD"
        : methodName
  const rate = feeConfig.methods[key] || {
    percent: feeConfig.default_percent,
    fixed: feeConfig.default_fixed,
  }
  const percent = Number(rate.percent || 0)
  const fixed = Number(rate.fixed || 0)

  if (!Number.isFinite(amountBase) || amountBase <= 0) {
    return { fee: 0, total: 0, percent, fixed }
  }

  if (coverFee) {
    const denom = 1 - percent / 100
    const total = denom > 0 ? Math.ceil((amountBase + fixed) / denom) : Math.ceil(amountBase + fixed)
    return { fee: Math.max(0, total - amountBase), total, percent, fixed }
  }

  const fee = Math.round((amountBase * percent) / 100 + fixed)
  return { fee, total: amountBase, percent, fixed }
}

export const publicDonationsService = {
  async getConfig(): Promise<PublicDonationsConfig> {
    const { data } = await axiosInstance.get<ApiResponse<PublicDonationsConfig>>(
      API_ENDPOINTS.PUBLIC_DONATIONS.CONFIG
    )
    return data.data!
  },

  async getPseBanks(): Promise<PseBank[]> {
    const { data } = await axiosInstance.get<ApiResponse<PseBank[]>>(
      API_ENDPOINTS.PUBLIC_DONATIONS.PSE_BANKS
    )
    return data.data ?? []
  },

  async lookupDonor(payload: {
    doc_type: string
    doc_number: string
    turnstile_token?: string | null
  }): Promise<DonorLookupResult> {
    const { data } = await axiosInstance.post<ApiResponse<DonorLookupResult>>(
      API_ENDPOINTS.PUBLIC_DONATIONS.LOOKUP,
      payload
    )
    return data.data!
  },

  async createIntent(payload: CreateDonationIntentPayload): Promise<DonationIntentCreated> {
    const { data } = await axiosInstance.post<ApiResponse<DonationIntentCreated>>(
      API_ENDPOINTS.PUBLIC_DONATIONS.CREATE_INTENT,
      payload
    )
    return data.data!
  },

  async executePayment(
    reference: string,
    payload: ExecutePaymentPayload
  ): Promise<ExecutePaymentResult> {
    const { data } = await axiosInstance.post<ApiResponse<ExecutePaymentResult>>(
      API_ENDPOINTS.PUBLIC_DONATIONS.PAY_INTENT(reference),
      payload
    )
    return data.data!
  },

  async getIntentStatus(reference: string, sync = true): Promise<DonationIntentStatusResult> {
    const { data } = await axiosInstance.get<ApiResponse<DonationIntentStatusResult>>(
      `${API_ENDPOINTS.PUBLIC_DONATIONS.INTENT_STATUS(reference)}?sync=${sync ? "true" : "false"}`
    )
    return data.data!
  },
}
