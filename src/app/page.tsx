import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main id="main" className="mx-auto flex w-full max-w-[1536px] flex-1 items-center px-6 lg:px-10">
        {/* Hero */}
        <section className="grid w-full items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-10">
          <div className="animate-fade-up">
            <p className="neu-sm inline-flex items-center gap-2 rounded-full px-3 py-1 text-caption font-medium text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-success-fg" />
              Free · No sign-up · Runs in your browser
            </p>
            <h1 className="mt-5 text-[2rem] font-bold leading-[1.12] tracking-tight sm:text-[2.75rem] xl:text-[3.5rem]">
              Answers from your documents,{" "}
              <span className="bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
                with the sources to prove it.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink xl:text-[19px]">
              Upload a contract, report or paper and ask anything about it. MyDocReader finds the
              relevant passages and writes a short answer that cites each one.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/workspace">
                  Open workspace <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/about">About the project</Link>
              </Button>
            </div>
            <p className="mt-5 text-caption text-ink-muted">PDF, DOCX and TXT, up to 25 MB per file.</p>
          </div>

          <ProductPreview />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/** Static illustration of the workspace, built from the real design tokens. */
function ProductPreview() {
  return (
    <figure
      className="glass relative rounded-4xl p-5 lg:p-7 animate-fade-up [animation-delay:120ms]"
      aria-label="Illustration of a cited answer in the workspace"
    >
      <div className="flex justify-end">
        <p className="brand-gradient rounded-2xl rounded-br-md px-4 py-2 text-secondary text-white shadow-neu-sm">
          What is the termination notice period?
        </p>
      </div>
      <div className="mt-4 flex gap-3">
        <LogoMark className="h-7 w-7 shrink-0" />
        <div className="neu-sm flex-1 rounded-2xl rounded-tl-md p-4 text-secondary text-ink">
          Either party may end the agreement with <strong className="text-ink-strong">30 days’ written notice</strong>
          <Chip n={1} />. Notice must be sent to the registered address <Chip n={2} />.
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          { n: 1, where: "Page 12 · Termination", match: 84 },
          { n: 2, where: "Page 14 · Notices", match: 71 },
        ].map((s) => (
          <div key={s.n} className="rounded-2xl bg-white/50 p-3">
            <div className="flex items-center gap-2">
              <Chip n={s.n} />
              <span className="truncate text-caption font-medium text-ink-strong">service-agreement.pdf</span>
            </div>
            <p className="mt-1 text-caption text-ink-muted">{s.where}</p>
            <div className="neu-inset mt-2 h-1.5 overflow-hidden rounded-full">
              <div className="brand-gradient h-full rounded-full" style={{ width: `${s.match}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="neu-inset mt-4 flex items-center gap-2 rounded-2xl px-4 py-3" aria-hidden="true">
        <span className="flex-1 truncate text-secondary text-ink-muted">Ask a follow-up question…</span>
        <span className="brand-gradient flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-neu-sm">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
      <figcaption className="sr-only">
        An example question with an answer that cites two passages from a PDF.
      </figcaption>
    </figure>
  );
}

function Chip({ n }: { n: number }) {
  return (
    <span className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-primary-100 px-1 align-[1px] text-caption font-semibold text-primary-700">
      {n}
    </span>
  );
}
