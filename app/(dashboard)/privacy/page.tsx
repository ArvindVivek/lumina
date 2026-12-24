import type { Metadata } from "next"
import { LegalArticle } from "@/components/lumina/legal-article"

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Lumina does with your information, in plain English.",
}

export default function PrivacyPage() {
  return <LegalArticle doc="privacy" />
}
