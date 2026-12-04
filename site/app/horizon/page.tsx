import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";
import { DIRECTIONS } from "@/components/horizon/stage";

// Experimental: the list of horizon directions, each opening the real homepage with that scene behind it.
export const metadata: Metadata = { title: "Horizon experiments", robots: { index: false, follow: false } };

const EXTRA: [string, string, string][] = [
  ["/horizon/visit", "A visit", "One of the curated views, chosen afresh each time the page is loaded."],
  ["/horizon/about", "About this view", "What is observed, what is simulated, and where each part comes from."],
  ["/horizon/orbit", "The procedural planet", "The scene drawn wholly from code in pull request 124, kept as the baseline."],
];

export default function Page() {
  const rows: [string, string, string][] = [
    ...Object.entries(DIRECTIONS).map(([key, d]): [string, string, string] => [`/horizon/${key}`, d.title, d.note]),
    ...EXTRA,
  ];
  return (
    <main className="page docpage">
      <div className="page-head">
        <Crumbs items={[["Horizon experiments", "/horizon"]]} />
        <h1>Horizon experiments</h1>
        <p className="lead ink2">
          The homepage with a different view from orbit behind it. Every view is built from the real planet: cloud as NASA&rsquo;s VIIRS instrument saw it on 22 November 2026, Blue Marble land and sea, Black Marble city lights, and air whose colour is computed. Nothing is live, and the cloud&rsquo;s movement is simulated. Not linked from the site.
        </p>
      </div>
      <div className="doc__pre">
        <dl className="doc__terms">
          {rows.map(([href, title, note]) => (
            <Fragment key={href}>
              <dt><Link href={href}>{title}</Link></dt>
              <dd>{note}</dd>
            </Fragment>
          ))}
        </dl>
      </div>
    </main>
  );
}
