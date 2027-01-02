import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How MyDocReader handles your documents and questions.",
};

const SECTIONS = [
  {
    title: "Your files stay in your browser",
    body: "Text extraction, splitting and search indexing all run on your device. The original file is never uploaded to our server.",
  },
  {
    title: "What is sent to the AI model",
    body: "When you ask a question, your question, up to six of the most relevant passages and the last few messages of the conversation are sent through our server to the AI provider you selected (OpenRouter, with Groq as a backup). Their privacy policies apply to that request.",
  },
  {
    title: "What we store",
    body: "Nothing on our servers. Indexed passages and the conversation are kept in your browser's storage so they survive a page refresh, and are deleted when you close the tab or choose Clear workspace.",
  },
  {
    title: "No accounts or tracking",
    body: "MyDocReader has no sign-up, no cookies for advertising and no analytics trackers.",
  },
  {
    title: "Please don't upload highly sensitive data",
    body: "Free AI models may log requests. Avoid uploading documents that contain passwords, health records or other information you can't share with a third party.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <h1 className="text-[28px] font-bold tracking-tight">Privacy</h1>
        <p className="mt-2 text-body text-ink-muted">A plain-language summary of how your data is handled.</p>
        <div className="glass mt-8 divide-y divide-white/70 rounded-3xl">
          {SECTIONS.map((s) => (
            <section key={s.title} className="p-6">
              <h2 className="text-[17px] font-semibold">{s.title}</h2>
              <p className="mt-1.5 text-body text-ink">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
