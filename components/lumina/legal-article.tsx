import { legalHtml, type LegalDoc } from "@/lib/legal"

/** The text of /privacy or /support (docs/PRIVACY.md, docs/SUPPORT.md) on one card. */
export function LegalArticle({ doc }: { doc: LegalDoc }) {
  return (
    <article className="mx-auto mt-2 max-w-3xl rounded-xl bg-surface px-5 py-6 shadow-[var(--shadow-card)] sm:px-10 sm:py-10">
      <div className="prose-doc" dangerouslySetInnerHTML={{ __html: legalHtml(doc) }} />
    </article>
  )
}
