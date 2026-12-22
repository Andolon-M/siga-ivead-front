import { Link } from "react-router-dom"
import { ArrowRight, BookOpen, Heart, QrCode, ShieldCheck } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { useTheme } from "@/shared/contexts/theme-provider"

export function DonationsSection() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const cardTheme = isDark ? "dark" : "light"
  return (
    <section
      id="donaciones"
      className="py-20 lg:py-28 bg-linear-to-b from-primary/5 via-background to-background border-t border-border/50"
    >
      <div className="container mx-auto px-4 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Texto y versículo */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                <Heart className="h-3.5 w-3.5" />
                Diezmos y Ofrendas
              </div>

              <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight text-balance">
                Siembra con alegría en la obra de Dios
              </h2>

              <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
                Ahora puedes entregar tus diezmos y ofrendas en línea de forma rápida, segura y transparente, o transferir sin comisión usando nuestra llave oficial Bre-B.
              </p>

              <div className="rounded-2xl border border-primary/20 bg-card/80 p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                  <BookOpen className="h-3.5 w-3.5" />
                  2 Corintios 9:7
                </div>
                <p className="text-sm md:text-base italic text-foreground/90 leading-relaxed">
                  “Cada uno dé como propuso en su corazón: no con tristeza, ni por necesidad, porque Dios ama al dador alegre.”
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button asChild size="lg" className="px-7 py-6 text-base font-semibold rounded-xl shadow-md">
                  <Link to="/donar">
                    Ir al portal de donaciones
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Tarjeta de medios de pago */}
            <div className="lg:col-span-5">
              <Card className="border-primary/20 shadow-lg bg-card/90 backdrop-blur-sm">
                <CardContent className="p-6 space-y-5">
                  <div className="space-y-1">
                    <h3 className="font-bold text-lg">Medios de pago disponibles</h3>
                    <p className="text-xs text-muted-foreground">
                      Conciliación automática con tesorería en línea o envío de comprobante por WhatsApp con SARA.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center justify-center h-14 px-3 rounded-lg bg-muted/30 border border-border/50">
                      <img
                        src="/images/logos_pasarela/breb/logo-bre-b.svg"
                        alt="Bre-B"
                        className="h-7 w-auto object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-center h-14 px-3 rounded-lg bg-muted/30 border border-border/50">
                      <img
                        src="/images/logos_pasarela/pse/pse-seeklogo.png"
                        alt="PSE"
                        className="h-9 w-auto object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-center h-14 px-3 rounded-lg bg-muted/30 border border-border/50">
                      <img
                        src="/images/logos_pasarela/nequi/nequi.svg"
                        alt="Nequi"
                        className="h-7 w-auto object-contain dark:brightness-0 dark:invert"
                      />
                    </div>
                    <div className="flex items-center justify-center h-14 px-3 rounded-lg bg-muted/30 border border-border/50 overflow-hidden">
                      <img
                        src="/images/logos_pasarela/bancolombia/bancolombia-com-brandmark.svg"
                        alt="Bancolombia"
                        className="h-10 max-w-full w-auto object-contain scale-115 dark:brightness-0 dark:invert"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {[
                      { name: "Visa", src: `https://checkout.bold.co/library/assets/payment-methods/${cardTheme}/visa.svg`, h: "h-5" },
                      { name: "Mastercard", src: `https://checkout.bold.co/library/assets/payment-methods/${cardTheme}/mastercard.svg`, h: "h-5" },
                      { name: "Amex", src: `https://checkout.bold.co/library/assets/payment-methods/${cardTheme}/amex.svg`, h: "h-5" },
                      { name: "Diners", src: `https://checkout.bold.co/library/assets/payment-methods/${cardTheme}/diners.png`, h: "h-5" },
                      { name: "Codensa", src: `https://checkout.bold.co/library/assets/payment-methods/${cardTheme}/codensa.png`, h: "h-4" },
                    ].map((card) => (
                      <img key={card.name} src={card.src} alt={card.name} className={`${card.h} w-auto object-contain`} />
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                      <span>Pasarela segura Bold</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <QrCode className="h-4 w-4 text-primary shrink-0" />
                      <span>Llave Bre-B sin comisión</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
