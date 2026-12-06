import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { DoNotTrack } from "@/components/Visits";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What AtlasSkills stores, where, and how to remove it.",
  alternates: { canonical: "/privacy" },
};

// Draft written from what the site's code stores (db/schema.sql, lib/mcp-guard.ts, lib/visits.ts with app/api/visit,
// the browser storage in components/install-choice.ts, HomeHero and GuideProgress). It has not been reviewed; keep the notice until it has.
export default function Privacy() {
  return (
    <DocPage
      path="/privacy"
      title="Privacy"
      lead="You can read and copy everything on this site without an account. This page lists what is stored when you do more than that, and where."
      notice={<><strong>5 Dec 2026.</strong> Written from what the site stores today. Not reviewed yet, so don’t rely on it as a final policy.</>}
      sections={[
        {
          id: "reading", title: "Reading the site",
          body: <>
            <p>The site is hosted on Vercel. Like any web host, Vercel keeps request logs, which include your IP address, the page you asked for and the time. There are no ads and no third-party trackers.</p>
            <p>Vercel Web Analytics counts page views without cookies. It tells visitors apart within a single day only, from a short-lived hash it does not keep, so it cannot see who comes back.</p>
            <p>The sign-in service, Clerk, loads only on the sign-in and account pages and for visitors who are already signed in. It sets cookies that keep you signed in. Other pages check one of those cookies in your browser to decide whether to load it; that check sends nothing anywhere.</p>
          </>,
        },
        {
          id: "visits", title: "Counting return visits",
          body: <>
            <p>To count how many people come back over a week or a month, the site can keep a random visitor id in a first-party cookie (<code>ak_vid</code>). The id is made up when it is set and says nothing about you. We don’t tie it to your IP address, browser details or account, and we never sell or share it.</p>
            <p>With each page you open, we store the time, that id, the page’s address without anything after a <code>?</code>, your country (from Vercel’s location of the request, not your IP address itself) and, when you arrived from another site, only that site’s name. Page views are deleted after 13 months. The cookie lasts 13 months from when it is set and is not renewed.</p>
            <p>In the EU, the EEA, the UK and Switzerland, and wherever we can’t tell your country, no id is set unless you choose Allow on the banner that asks. Elsewhere it is set by default. Choosing Don’t allow, or Do not track me at the foot of any page, removes the id and keeps a second cookie (<code>ak_track</code>) that remembers your choice, so nothing is counted from then on. If your browser sends a Global Privacy Control signal, we treat it the same way. Automated browsers and crawlers are never counted.</p>
            <p><DoNotTrack className="textbtn" /></p>
          </>,
        },
        {
          id: "browser", title: "In your browser",
          body: <>
            <p>Two things are kept in your own browser’s local storage and never sent to us: the agent you last picked on the install page, and which steps of the <Link href="/start">first-app guide</Link> and lessons you have finished. Clearing your browsing data removes both. For the length of a visit only, the browser also notes whether the homepage opening has played, whether the Install button just copied the command, and whether you just followed Start here (so the guide can offer an account once).</p>
          </>,
        },
        {
          id: "accounts", title: "If you sign in",
          body: <>
            <p>Accounts are optional and are handled by Clerk, which stores your sign-in details: your email address, and your name and picture if your sign-in provider shares them.</p>
            <p>Your collections are stored in a Neon Postgres database: each collection’s name, whether it is shared, when it was made and changed, and the ids of the prompts and skills in it, linked to your Clerk account id. A collection is private unless you share it; a shared collection has a public page anyone with the link can open.</p>
          </>,
        },
        {
          id: "mcp", title: "The MCP server",
          body: <>
            <p>The read-only MCP server counts calls per day in total, to enforce a daily limit. It does not record who made them. To limit how often one visitor can call it, it holds your IP address in memory for about a minute and does not save it.</p>
          </>,
        },
        {
          id: "control", title: "Removing your data",
          body: <>
            <p>You can rename or delete any collection, and remove items from it, on your Collections page. Deleting a collection removes its items with it.</p>
            <p>A way to export everything and delete your whole account in one place is planned. Until it exists, ask us and we will do it by hand.</p>
          </>,
        },
        {
          id: "sharing", title: "Who we share it with",
          body: <>
            <p>Only the services that run the site: Vercel for hosting and analytics, Clerk for accounts and Neon for the database. We don’t sell or rent your data, and we don’t share it with advertisers.</p>
          </>,
        },
      ]}
    />
  );
}
