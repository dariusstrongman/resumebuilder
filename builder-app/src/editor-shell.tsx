/** First paint for the editor routes: the same grid as the real workspace (toolbar, 35% editor panel, page area),
 * filled with grey blocks, so nothing moves when the real editor replaces it. No centered loader box. */
export function EditorShell() {
  return (
    <div className="workspace shell" aria-busy="true">
      <div className="document-actions">
        <div className="document-title shell-block shell-title" />
      </div>
      <main className="editor-layout">
        <aside className="editor-panel" aria-label="Resume editor">
          <nav className="desktop-modes" aria-hidden="true">
            <span className="shell-block shell-tab" />
            <span className="shell-block shell-tab" />
          </nav>
          <div className="panel-scroll">
            {[0, 1, 2, 3, 4].map((n) => (
              <div key={n} className="shell-block shell-row" />
            ))}
          </div>
        </aside>
        <section className="preview-panel" role="status">
          <span className="sr-only">Opening resume...</span>
          <div className="shell-block shell-page" />
        </section>
      </main>
    </div>
  );
}
