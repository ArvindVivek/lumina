import type { Metadata } from "next"
import { LegalArticle } from "@/components/lumina/legal-article"

export const metadata: Metadata = {
  title: "Support",
  description: "Answers to common questions about Lumina, and how to reach us.",
}

export default function SupportPage() {
  return <LegalArticle doc="support" />
}
