import { Navigation } from "@/modules/landing/components/navigation"
import { HeroSection } from "@/modules/landing/components/sections/hero-section"
import { UpcomingHighlightsSection } from "@/modules/landing/components/sections/upcoming-highlights-section"
import { MeetingsSection } from "@/modules/landing/components/sections/meetings-section"
import { ContentSection } from "@/modules/landing/components/sections/content-section"
import { AboutSection } from "@/modules/landing/components/sections/about-section"
import { ValuesSection } from "@/modules/landing/components/sections/values-section"
import { DonationsSection } from "@/modules/landing/components/sections/donations-section"
import { ContactSection } from "@/modules/landing/components/sections/contact-section"
import { Footer } from "@/modules/landing/components/footer"

export function LandingPage() {
  return (
    <main className="min-h-screen">
      <Navigation />
      <HeroSection />
      <UpcomingHighlightsSection />
      <MeetingsSection />
      <ContentSection />
      <AboutSection />
      <ValuesSection />
      <DonationsSection />
      <ContactSection />
      <Footer />
    </main>
  )
}

