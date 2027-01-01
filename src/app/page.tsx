import Link from "next/link";
import {
  ArrowRight,
  Binary,
  FileText,
  MessageSquareQuote,
  ScanSearch,
  ScissorsLineDashed,
  ShieldCheck,
  Target,
  UploadCloud,
  Workflow,
  Wrench,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const STATS = [
  { value: "100%", label: "of test questions find the right passage in the top 5" },
  { value: "86%", label: "rank the right passage first" },
  { value: "0", label: "files uploaded to a server: reading and search run in your browser" },
];

const TECH = [
  { group: "Frontend", items: ["Next.js 15", "React 19", "TypeScript", "Tailwind CSS"] },
  { group: "AI and search", items: ["Transformers.js", "all-MiniLM-L6-v2", "Vector search", "OpenRouter", "Groq"] },
  { group: "Documents and storage", items: ["pdf.js", "Mammoth", "Web Worker", "IndexedDB"] },
  { group: "Quality", items: ["Vitest", "ESLint", "GitHub Actions", "Retrieval eval"] },
];

const WORKFLOW = [
  { icon: UploadCloud, title: "Upload", text: "Add PDF, DOCX or TXT files. Type and size (25 MB) are checked first." },
  { icon: FileText, title: "Extract", text: "pdf.js and Mammoth read the text page by page and keep the headings." },
  { icon: ScissorsLineDashed, title: "Chunk", text: "Text is split into short passages that never cross a page or section." },
  { icon: Binary, title: "Embed", text: "MiniLM turns each passage into a vector in a Web Worker, saved in IndexedDB." },
  { icon: ScanSearch, title: "Retrieve", text: "Your question is embedded and the 5 closest passages are picked." },
  { icon: MessageSquareQuote, title: "Answer", text: "The AI answers only from those passages and cites each one as [1], [2]." },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main id="main" className="mx-auto w-full max-w-[1536px] flex-1 px-6 lg:px-10">
        {/* Hero */}
        <section className="grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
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
                <Link href="#about">About the project</Link>
              </Button>
            </div>
            <p className="mt-5 text-caption text-ink-muted">PDF, DOCX and TXT, up to 25 MB per file.</p>
          </div>

          <ProductPreview />
        </section>

        {/* About the project */}
        <section id="about" className="scroll-mt-24 pb-16" aria-labelledby="about-title">
          <p className="text-caption font-semibold uppercase tracking-wider text-accent-600">About the project</p>
          <h2 id="about-title" className="mt-1 text-[26px] font-bold tracking-tight">
            Why MyDocReader exists and how it is built
          </h2>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.25fr]">
            {/* Goal */}
            <article className="neu flex flex-col rounded-3xl p-6 lg:p-8" aria-labelledby="goal-title">
              <SubHeading id="goal-title" icon={Target} label="Goal and motive" />
              <p className="mt-4 text-body leading-relaxed text-ink">
                Long documents such as contracts, handbooks and research papers take time to read, and
                general AI chatbots answer confidently without showing where an answer came from.
              </p>
              <p className="mt-3 text-body leading-relaxed text-ink">
                MyDocReader gives fast answers you can check. Every claim points to the exact passage,
                page and section it came from, and your files stay in your browser: only the few
                passages that match your question are sent to the AI.
              </p>
              <dl className="mt-6 grid gap-3 sm:grid-cols-3 lg:mt-auto lg:pt-6">
                {STATS.map((s) => (
                  <div key={s.value} className="neu-inset rounded-2xl p-4">
                    <dt className="sr-only">{s.label}</dt>
                    <dd className="text-[24px] font-bold text-primary-700">{s.value}</dd>
                    <dd className="mt-0.5 text-caption leading-snug text-ink-muted">{s.label}</dd>
                  </div>
                ))}
              </dl>
            </article>

            {/* Technology */}
            <article className="neu rounded-3xl p-6 lg:p-8" aria-labelledby="tech-title">
              <SubHeading id="tech-title" icon={Wrench} label="Technology used" />
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {TECH.map((t) => (
                  <div key={t.group}>
                    <h4 className="text-secondary font-semibold text-ink-strong">{t.group}</h4>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {t.items.map((item) => (
                        <li
                          key={item}
                          className="rounded-xl border border-white/70 bg-white/55 px-3 py-1.5 text-secondary text-ink shadow-neu-sm"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-secondary leading-relaxed text-ink-muted">
                Embeddings run locally with Transformers.js, so indexing costs nothing and documents are
                never stored on a server. Answers stream from free OpenRouter models, with Groq as an
                automatic fallback when a model is busy.
              </p>
            </article>
          </div>

          {/* Workflow */}
          <article className="glass mt-5 rounded-3xl p-6 lg:p-8" aria-labelledby="flow-title">
            <SubHeading id="flow-title" icon={Workflow} label="Workflow" />
            <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {WORKFLOW.map((step, i) => (
                <li key={step.title} className="neu-sm relative rounded-2xl p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="neu-inset flex h-9 w-9 items-center justify-center rounded-xl text-primary-600">
                      <step.icon className="h-4 w-4" />
                    </span>
                    <span className="text-caption font-semibold text-accent-600">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h4 className="mt-3 text-body font-semibold text-ink-strong">{step.title}</h4>
                  <p className="mt-1 text-secondary leading-relaxed text-ink">{step.text}</p>
                </li>
              ))}
            </ol>
          </article>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SubHeading({ id, icon: Icon, label }: { id: string; icon: typeof Target; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="neu-inset flex h-10 w-10 items-center justify-center rounded-xl text-primary-600">
        <Icon className="h-5 w-5" />
      </span>
      <h3 id={id} className="text-[19px] font-semibold text-ink-strong">
        {label}
      </h3>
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
