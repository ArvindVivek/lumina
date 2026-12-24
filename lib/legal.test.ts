import { describe, expect, it } from "vitest";
import { legalHtml, renderMarkdown } from "@/lib/legal";

describe("the privacy and support pages", () => {
  it("render this app's own text, with no Markdown left over", () => {
    expect(legalHtml("privacy")).toMatch(/^<h1>Lumina Privacy Policy<\/h1>/);
    expect(legalHtml("support")).toMatch(/^<h1>Lumina Support<\/h1>/);
    for (const doc of ["privacy", "support"] as const) expect(legalHtml(doc)).not.toMatch(/\*\*|\]\(|^#/m);
  });

  it("link to each other here, never to the studio site's old copies", () => {
    expect(legalHtml("support")).toContain('<a href="/privacy">privacy policy</a>');
    for (const doc of ["privacy", "support"] as const) expect(legalHtml(doc)).not.toContain("/apps/");
  });

  it("escape HTML and only link to https or this site", () => {
    expect(renderMarkdown("<b>x</b> [a](javascript:alert) [b](/privacy)")).toBe('<p>&lt;b&gt;x&lt;/b&gt; [a](javascript:alert) <a href="/privacy">b</a></p>');
    expect(renderMarkdown("Two:\n- one\n  more\n- two\n\nEnd")).toBe("<p>Two:</p>\n<ul><li>one more</li><li>two</li></ul>\n<p>End</p>");
  });
});
