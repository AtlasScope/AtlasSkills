import { InstallPage } from "./InstallPage";
import { SITE } from "@/lib/site";
import { counts, groups } from "@/lib/content";
import type { Place } from "./InstallPaths";

export function InstallRoute({ account }: { account: boolean }) {
  // What the one plugin installs: its commands under the group each belongs to, in the order the skills page uses.
  const groupLines = groups.map((g) => ({ id: g.id, title: g.title, line: g.line, type: g.skills.map((n) => `/${n}`) }));
  // The explore drawer: each part of the site.
  const places: Place[] = [
    { href: "/prompts", icon: "prompts", title: "Prompts" },
    { href: "/skills", icon: "skills", title: "Skills" },
    { href: "/fix", icon: "fix", title: "Fix a problem" },
    { href: "/start", icon: "start", title: "New to coding agents?" },
  ];
  return (
    <InstallPage places={places} groupLines={groupLines} account={account}>
      All {counts.skills} skills were written for AtlasSkills.{" "}
      <a href={`${SITE.repo}/blob/main/CREDITS.md`}>Credits and licenses</a>
    </InstallPage>
  );
}
