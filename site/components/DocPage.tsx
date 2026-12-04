import { Crumbs } from "./Crumbs";

// A reading page (About, Privacy, Terms, the MCP server): a large light title and lead, an optional draft note and
// intro, then numbered sections, each with its title in a narrow column that stays in view beside its text.
export type DocSection = { id: string; title: string; body: React.ReactNode };

export function DocPage({ path, title, crumb = title, lead, notice, intro, sections }: {
  path: string; title: string; crumb?: string; lead: React.ReactNode; notice?: React.ReactNode; intro?: React.ReactNode; sections: DocSection[];
}) {
  return (
    <main className="page docpage">
      <header className="doc__hero">
        <Crumbs items={[[crumb, path]]} />
        <h1>{title}</h1>
        <p className="doc__lead">{lead}</p>
        {notice && <p className="doc__draft"><span className="tag tag--warn">Draft</span><span>{notice}</span></p>}
      </header>
      {intro && <div className="doc__pre">{intro}</div>}
      <div className="doc__body">
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className="doc__sec" aria-labelledby={`${s.id}-h`}>
            <h2 id={`${s.id}-h`}><span className="doc__num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>{s.title}</h2>
            <div className="doc__text">{s.body}</div>
          </section>
        ))}
      </div>
    </main>
  );
}
