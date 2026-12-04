import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { GuideCards, GuideResume } from "@/components/GuideProgress";
import { StartWelcome } from "@/components/StartWelcome";
import { STEPS, LESSONS, TESTED } from "@/lib/start";
import { authEnabled } from "@/lib/site";

export const metadata: Metadata = {
  title: "Build and publish your first app with a coding agent",
  description: "Eight steps from no coding agent to a reading-list app at a public address, then five short lessons. No database, no API keys, no terminal.",
  alternates: { canonical: "/start" },
};

const NEED = ["About an hour", "Mac or Windows", "A paid Claude plan, or an agent you use", "Free GitHub and Vercel accounts"];

// The guide's one hub: the promise, the one lit action (Start or Continue), then the eight steps and the five lessons
// as numbered cards that remember what you have finished. /learn redirects to #lessons.
export default function Start() {
  return (
    <main className="page start">
      <header className="page-head start__head">
        <Crumbs items={[["Get started", "/start"]]} />
        <h1>Build your first app</h1>
        <p className="lead">Eight steps to a small app at your own web address, then five short lessons. No terminal.</p>
        <div className="start__go">
          <GuideResume items={STEPS} base="/start" store="start" lead after={[`Lessons: ${LESSONS[0].title}`, `/learn/${LESSONS[0].slug}`]} />
          <Link className="btn btn--ghost" href="/start/create">Already use an agent? Skip to step 3</Link>
        </div>
        <ul className="start__need" aria-label="What you need">
          {NEED.map((t) => <li key={t}>{t}</li>)}
        </ul>
        {!TESTED && <p className="start__note">Written against the official sign-up pages on 9 Nov 2026; not yet tested with a first-time user.</p>}
      </header>

      <StartWelcome enabled={authEnabled()} />

      <section className="start__part" aria-labelledby="steps-h">
        <h2 id="steps-h">Build the app <span>{STEPS.length} steps</span></h2>
        <GuideCards items={STEPS} base="/start" store="start" label="Steps" />
      </section>

      <section className="start__part" id="lessons" aria-labelledby="lessons-h">
        <div className="start__row">
          <h2 id="lessons-h">Then learn the basics <span>{LESSONS.length} lessons</span></h2>
          <GuideResume items={LESSONS} base="/learn" store="learn" />
        </div>
        <GuideCards items={LESSONS} base="/learn" store="learn" label="Lessons" />
      </section>
    </main>
  );
}
