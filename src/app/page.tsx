import Link from "next/link";
import { ArrowRight, FileSearch, MessageSquareText, ShieldCheck, UploadCloud } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    icon: UploadCloud,
    title: "Upload",
    text: "Add PDF, Word or text files. They are read and indexed inside your browser.",
  },
  {
    icon: MessageSquareText,
    title: "Ask",
    text: "Ask questions in plain language, such as “What is the notice period?”",
  },
  {
    icon: FileSearch,
    title: "Verify",
    text: "Each answer cites numbered passages with the file, page and section, so you can check them.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-6">
        {/* Hero */}
        <section className="grid items-center gap-10 py-12 lg:grid-cols-[1.05fr_1fr] lg:py-16">
          <div className="animate-fade-up">
            <p className="neu-sm inline-flex items-center gap-2 rounded-full px-3 py-1 text-caption font-medium text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-success-fg" />
              Free · No sign-up · Runs in your browser
            </p>
            <h1 className="mt-5 text-[2rem] font-bold leading-[1.15] tracking-tight sm:text-[2.75rem]">
              Answers from your documents,{" "}
              <span className="bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
                with the sources to prove it.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-ink">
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
                <Link href="#how-it-works">How it works</Link>
              </Button>
            </div>
            <p className="mt-5 text-caption text-ink-muted">PDF, DOCX and TXT, up to 25 MB per file.</p>
          </div>

          <ProductPreview />
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24 pb-14" aria-labelledby="how-title">
          <h2 id="how-title" className="text-[22px] font-semibold">
            How it works
          </h2>
          <ol className="mt-5 grid gap-5 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="neu rounded-3xl p-6">
                <div className="flex items-center gap-3">
                  <span className="neu-inset flex h-11 w-11 items-center justify-center rounded-2xl text-primary-600">
                    <step.icon className="h-5 w-5" />
                  </span>
                  <span className="text-caption font-semibold uppercase tracking-wider text-accent-600">
                    Step {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-[17px] font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-body text-ink">{step.text}</p>
              </li>
            ))}
          </ol>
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
      className="glass relative rounded-4xl p-5 animate-fade-up [animation-delay:120ms]"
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
