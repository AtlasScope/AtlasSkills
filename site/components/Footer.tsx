import Link from "next/link";
import { AtlasScopeLogo } from "./AtlasScopeLogo";
import { SITE } from "@/lib/site";
import { DoNotTrack } from "./Visits";

// The site footer: the AtlasScope lockup with one line on licenses, then three short groups of links.
const GROUPS: { title: string; links: [string, string][] }[] = [
  { title: "Library", links: [["Prompts", "/prompts"], ["Skills", "/skills"], ["Fix a problem", "/fix"]] },
  { title: "Use it", links: [["Start here", "/start"], ["Connect your agent", "/mcp-setup"], ["GitHub", SITE.repo], ["llms.txt", "/llms.txt"]] },
  { title: "AtlasScope", links: [["About", "/about"], ["Credits", `${SITE.repo}/blob/main/CREDITS.md`], ["Privacy", "/privacy"], ["Terms", "/terms"]] },
];

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot__brand">
        <Link className="foot__logo" href="/" aria-label="AtlasSkills by AtlasScope, home"><AtlasScopeLogo /></Link>
        <p>AtlasSkills is free and MIT licensed. Every skill was written for it.</p>
      </div>
      {GROUPS.map((g) => (
        <nav key={g.title} className="foot__group" aria-label={g.title}>
          <h2>{g.title}</h2>
          <ul>
            {g.links.map(([label, href]) => (
              <li key={label}>{href.startsWith("/") && !href.endsWith(".txt") ? <Link href={href}>{label}</Link> : <a href={href}>{label}</a>}</li>
            ))}
            {g.title === "AtlasScope" && <li><DoNotTrack /></li>}
          </ul>
        </nav>
      ))}
    </footer>
  );
}
