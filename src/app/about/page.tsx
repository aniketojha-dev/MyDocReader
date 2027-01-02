import type { Metadata } from "next";
import {
  Binary,
  FileText,
  MessageSquareQuote,
  ScanSearch,
  ScissorsLineDashed,
  Target,
  UploadCloud,
  Workflow,
  Wrench,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export const metadata: Metadata = {
  title: "About",
  description: "The goal behind MyDocReader, the technology it uses and how a question becomes a cited answer.",
};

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

export default function AboutPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[1536px] flex-1 px-6 py-10 lg:px-10 lg:py-14">
        <section aria-labelledby="about-title">
          <p className="text-caption font-semibold uppercase tracking-wider text-accent-600">About the project</p>
          <h1 id="about-title" className="mt-1 text-[28px] font-bold tracking-tight">
            Why MyDocReader exists and how it is built
          </h1>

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
                    <h3 className="text-secondary font-semibold text-ink-strong">{t.group}</h3>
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
                  <h3 className="mt-3 text-body font-semibold text-ink-strong">{step.title}</h3>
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
      <h2 id={id} className="text-[19px] font-semibold text-ink-strong">
        {label}
      </h2>
    </div>
  );
}
