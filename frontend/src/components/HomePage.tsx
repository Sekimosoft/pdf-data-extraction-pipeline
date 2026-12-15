"use client";

import { Workspace } from "./Workspace";
import { useState } from "react";
import { UploadForm } from "@/components/UploadForm";
import { ResultPanel } from "@/components/ResultPanel";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLocale } from "@/lib/locale-context";
import { getMessages } from "@/lib/i18n";
import type { ExtractResponse } from "@/lib/api";
import { colors, layout, wrapText } from "@/lib/theme";

export function HomePage() {
  const { locale } = useLocale();
  const t = getMessages(locale);
  const [response, setResponse] = useState<ExtractResponse | null>(null);
  const [classic, setClassic] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleResult = (result: ExtractResponse) => {
    setResponse(result);
    if (result.resultMode === "extraction_error") {
      setError(result.validationIssues[0]?.message ?? t.errExtractionFailed);
      return;
    }
    if (result.resultMode === "invoice_structured" && !result.success) {
      setError(t.errValidationFailed);
      return;
    }
    setError("");
  };

  const showResult =
    response &&
    (response.resultMode === "text_preview" ||
      (response.resultMode === "invoice_structured" && response.data));

  return (
    <main style={layout.page}>
      <div style={layout.container}>
        <header style={{ marginBottom: "2rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "1rem",
              flexWrap: "wrap",
              marginBottom: "0.5rem",
            }}
          >
            <p style={{ color: colors.accent, fontWeight: 600, margin: 0, fontSize: "0.875rem" }}>
              {t.brand}
            </p>
            <LanguageToggle />
          </div>
          <h1 style={{ margin: "0 0 0.75rem", fontSize: "clamp(1.75rem, 4vw, 2.25rem)" }}>
            {t.title}
          </h1>
          <p style={{ color: colors.muted, margin: 0, maxWidth: 640, lineHeight: 1.6, ...wrapText }}>
            {t.description}
          </p>
        </header>
        {locale === "en" && <div className="switcher">
          <button aria-pressed={!classic} onClick={()=>setClassic(false)}>Batch workspace</button>
          <button aria-pressed={classic} onClick={()=>setClassic(true)}>Single PDF · Classic</button>
        </div>}
        <div hidden={locale !== "en" || classic}><Workspace /></div>
        <div hidden={locale === "en" && !classic}>
        {locale === "en" && (
          <aside className="demoGuide" aria-label="Sample instructions">
            <strong>Real text extraction · Synthetic invoices only. No OCR or scanned documents.</strong>
            <p>Try it in 3 steps · No sign-up required</p>
            <ol><li>Download the sample PDF.</li><li>Upload it and select Extract data.</li><li>Check the USD total and export JSON or CSV.</li></ol>
            <div role="status">{loading ? "Working… The sample service may take a minute to start." : error ? "If the service is starting, wait a moment and retry." : "Use fictional data only."}</div>
          </aside>
        )}

        <div
          style={{
            margin: "0 0 1.5rem",
            padding: "0.75rem 1rem",
            background: colors.surfaceAlt,
            border: `1px solid ${colors.border}`,
            borderRadius: 8,
            color: colors.muted,
            fontSize: "0.875rem",
          }}
        >
          <p style={{ margin: "0 0 0.5rem", fontWeight: 600, color: colors.text }}>{t.scopeTitle}</p>
          <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
            <li>{t.scopeTextBased}</li>
            <li>{t.scopeNoOcr}</li>
            <li>{t.scopeInvoiceTemplates}</li>
            <li>{t.scopeTextPreview}</li>
          </ul>
        </div>

        <p
          style={{
            margin: "0 0 1.5rem",
            padding: "0.75rem 1rem",
            background: colors.surfaceAlt,
            border: `1px solid ${colors.border}`,
            borderRadius: 8,
            color: colors.muted,
            fontSize: "0.875rem",
            ...wrapText,
          }}
        >
          {t.demoNotice}
        </p>

        <div style={{ display: "grid", gap: "1.5rem", minWidth: 0, maxWidth: "100%" }}>
          <section style={layout.card}>
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.125rem" }}>{t.sectionUpload}</h2>
            <fieldset disabled={loading} style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}>
            <UploadForm onResult={handleResult} onError={(message) => { setResponse(null); setError(message); }} onLoading={setLoading} />
            </fieldset>
            {loading && (
              <p style={{ color: colors.muted, marginTop: "1rem", marginBottom: 0 }} role="status">
                {t.extracting}
              </p>
            )}
            {error && (
              <p style={{ color: colors.danger, marginTop: "1rem", marginBottom: 0, ...wrapText }} role="alert">
                {error}
              </p>
            )}
          </section>

          {showResult && (
            <section style={layout.card}>
              <ResultPanel response={response} />
            </section>
          )}
        </div>

        </div>
        {locale === "en" && (
          <nav className="demoLinks" aria-label="Project resources">
            <span>Technology Stack · Next.js, TypeScript, Python, FastAPI</span>
            <a href="https://github.com/Sekimosoft/pdf-data-extraction-pipeline">GitHub</a>
            <a href="https://sekimosoft.com/">Back to Sekimosoft</a>
            <a href="https://sekimosoft.com/contact/project">Discuss Your Project</a>
          </nav>
        )}
        <footer style={{ marginTop: "2.5rem", color: colors.muted, fontSize: "0.875rem", ...wrapText }}>
          {t.footer}
        </footer>
      </div>
    </main>
  );
}
