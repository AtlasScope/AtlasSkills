import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { Crumbs } from "@/components/Crumbs";

// Experimental: what the horizon view is made of, for the discreet "About this view" link under it. The wording has
// to stay true to components/horizon/PRODUCTION.md: nothing here is live, and the page says which parts are measured.
export const metadata: Metadata = { title: "About this view", robots: { index: false, follow: false } };

const ROWS: [string, string, string][] = [
  ["Cloud", "Observed", "NASA VIIRS on the NOAA-20 satellite, true-colour imagery of 22 November 2026, through NASA GIBS."],
  ["Cloud-top height", "Observed, then smoothed", "NASA's retrieved cloud properties for the same satellite and day (the GIBS rendering of the CLDPROP product), for the South Pacific views only. Gaps are filled from the cloud beside them."],
  ["Land and sea colour", "Observed, composited", "NASA Blue Marble Next Generation, December 2004."],
  ["City lights", "Observed, composited", "NASA Black Marble, 2016."],
  ["Cloud movement", "Simulated", "The cloud map is carried along the long-term average wind for its latitude, about 150 times faster than life. No storm forms or fades."],
  ["Sunlight, moonlight, twilight colour, shadows", "Computed", "A model of how air and cloud scatter light. The sun and moon are where the almanac puts them for the scene's date."],
  ["The orbit and the camera", "Invented", "A circular orbit 1,800 km up, chosen for the view. It is no real spacecraft's."],
];

export default function Page() {
  return (
    <main className="page docpage">
      <div className="page-head">
        <Crumbs items={[["About this view", "/horizon/about"]]} />
        <h1>About this view</h1>
        <p className="lead ink2">
          Horizon is an artistic orbital reconstruction using historical satellite imagery, simulated atmospheric movement and computational lighting.
        </p>
      </div>
      <div className="doc__pre doc__text">
        <p>It is not a live picture of the planet and not a photograph. The weather is that of one past day, and the way it moves on the page is a simulation.</p>
        <dl className="doc__terms">
          {ROWS.map(([part, kind, source]) => (
            <Fragment key={part}>
              <dt>{part}</dt>
              <dd><strong>{kind}.</strong> {source}</dd>
            </Fragment>
          ))}
        </dl>
        <p>
          We acknowledge the use of imagery provided by services from NASA&rsquo;s Global Imagery Browse Services (GIBS), part of NASA&rsquo;s Earth Science Data and Information System (ESDIS). Blue Marble and Black Marble imagery by NASA Earth Observatory. NASA does not endorse Agent Kit.
        </p>
        <p><Link href="/horizon">All the experimental views</Link></p>
      </div>
    </main>
  );
}
