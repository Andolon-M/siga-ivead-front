import { useEffect, useState } from "react"
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import { axiosInstance } from "@/shared/api"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { AuthLayout } from "../../components/auth-layout"
import { Mail, Lock, Eye, EyeOff, Loader2, ShieldCheck, ArrowLeft, KeyRound } from "lucide-react"
import { authService } from "../../services/auth.service"
import { useAuth } from "@/shared/contexts/auth-context"
import type { LoginCredentials } from "../../types"

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)

  useEffect(() => {
    const gToken = searchParams.get("google_token")
    const gError = searchParams.get("google_error")

    if (gToken) {
      const next = new URLSearchParams(searchParams)
      next.delete("google_token")
      setSearchParams(next, { replace: true })
      setIsLoading(true)
      void login(gToken)
        .then(() => {
          navigate("/admin", { replace: true })
        })
        .catch(() => {
          setGoogleError("No se pudo completar el inicio de sesión con Google.")
        })
        .finally(() => setIsLoading(false))
      return
    }

    if (gError) {
      const msg =
        gError === "not_registered"
          ? "Tu correo de Google no tiene un usuario creado en SIGA. Solicita acceso al administrador."
          : "No se pudo iniciar sesión con Google. Inténtalo nuevamente."
      setGoogleError(msg)
      toast.error(msg)
      const next = new URLSearchParams(searchParams)
      next.delete("google_error")
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams, login, navigate])

  const handleGoogleLogin = () => {
    const base = String(axiosInstance.defaults.baseURL || "/api").replace(/\/+$/, "")
    window.location.href = `${base}/auth/google`
  }
  const [formData, setFormData] = useState<LoginCredentials>({
    email: "",
    password: "",
    rememberMe: false,
    trustDevice: true,
  })

  // Estado para el flujo de 2FA
  const [requires2FA, setRequires2FA] = useState(false)
  const [challengeToken, setChallengeToken] = useState("")
  const [twoFactorCode, setTwoFactorCode] = useState("")
  const [trustDevice, setTrustDevice] = useState(true)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    
    try {
      const willTrust = Boolean(formData.rememberMe)
      const result = await authService.login({
        ...formData,
        trustDevice: willTrust
      })

      // Si el backend solicita verificación de segundo factor (2FA)
      if (result.requires2FA && result.challengeToken) {
        setChallengeToken(result.challengeToken)
        setTrustDevice(willTrust)
        setRequires2FA(true)
        setIsLoading(false)
        return
      }

      if (result.token) {
        await login(result.token)
        const from = (location.state as any)?.from?.pathname || "/admin"
        navigate(from, { replace: true })
      }
    } catch (error) {
      console.error("Error al iniciar sesión:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!twoFactorCode.trim()) return

    setIsLoading(true)
    try {
      const token = await authService.verify2FA(challengeToken, twoFactorCode.trim(), trustDevice)
      await login(token)
      const from = (location.state as any)?.from?.pathname || "/admin"
      navigate(from, { replace: true })
    } catch (error) {
      console.error("Error al verificar 2FA:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // Vista del Desafío 2FA
  if (requires2FA) {
    return (
      <AuthLayout
        title="Verificación en Dos Pasos"
        subtitle="Ingresa el código de 6 dígitos de tu aplicación autenticadora o un código de respaldo"
      >
        <form onSubmit={handleVerify2FA} className="space-y-6">
          <div className="space-y-4">
            <div className="p-3 bg-muted/60 rounded-lg flex items-center gap-3 text-sm text-muted-foreground border">
              <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
              <span>Tu cuenta está protegida con autenticación de dos factores (2FA).</span>
            </div>

            <div className="space-y-2">
              <Label htmlFor="twoFactorCode">Código de Verificación</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="twoFactorCode"
                  type="text"
                  placeholder="Ej: 123456 o código de respaldo"
                  className="pl-10 tracking-widest text-base font-mono"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  maxLength={12}
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="trustDevice"
                checked={trustDevice}
                onCheckedChange={(checked) => setTrustDevice(checked as boolean)}
              />
              <Label htmlFor="trustDevice" className="text-sm font-normal cursor-pointer leading-tight">
                Confiar en este dispositivo por 30 días
                <span className="block text-xs text-muted-foreground mt-0.5">
                  No te volveremos a pedir 2FA en este equipo mientras mantengas actividad
                </span>
              </Label>
            </div>
          </div>

          <div className="space-y-3">
            <Button type="submit" className="w-full" disabled={isLoading || !twoFactorCode.trim()}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verificando...
                </>
              ) : (
                "Verificar y Acceder"
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              onClick={() => {
                setRequires2FA(false)
                setTwoFactorCode("")
                setChallengeToken("")
              }}
              disabled={isLoading}
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al inicio de sesión
            </Button>
          </div>
        </form>
      </AuthLayout>
    )
  }

  // Vista de Login normal
  return (
    <AuthLayout
      title="Iniciar Sesión"
      subtitle="Ingresa tus credenciales para acceder al sistema"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Correo Electrónico</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                className="pl-10"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                className="pl-10 pr-10"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-start gap-2">
              <Checkbox
                id="remember"
                checked={formData.rememberMe}
                onCheckedChange={(checked) =>
                  setFormData({
                    ...formData,
                    rememberMe: checked as boolean,
                    trustDevice: checked as boolean,
                  })
                }
                className="mt-0.5"
              />
              <Label htmlFor="remember" className="text-sm font-normal cursor-pointer leading-tight">
                Recordarme en este dispositivo
                <span className="block text-xs text-muted-foreground mt-0.5">
                  Confiar en este equipo por 30 días
                </span>
              </Label>
            </div>
            <Link to="/forgot-password" className="text-sm text-primary hover:underline shrink-0">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
        </div>

        {googleError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
            {googleError}
          </div>
        )}

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Iniciando sesión...
            </>
          ) : (
            "Iniciar Sesión"
          )}
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">o continúa con</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          disabled={isLoading}
          onClick={handleGoogleLogin}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Iniciar sesión con Google (Organización)
        </Button>

        <div className="text-center text-xs text-muted-foreground">
          Al iniciar sesión, aceptas nuestra{" "}
          <Link to="/privacy-policy" className="text-primary hover:underline">
            Política de Privacidad y tratamiento de datos
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}
