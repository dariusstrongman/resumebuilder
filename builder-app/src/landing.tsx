import { useState } from "react";
import {
  builderTemplates,
  type Template,
} from "@reactive-resume/schema/templates";
import type { ResumeStore, ResumeListing } from "./store";
import { SignInNudge } from "./journey";
import { benefits, questions } from "./landing-copy";
import { LookFacts, SamplePage } from "./look-picker";
import { SiteFooter } from "./site-footer";
import { blankResume, id } from "./model";

/** The landing page. Rendered at build time into builder/index.html (scripts/prerender.mjs) so the very first paint already has
 * its final layout, and again by the app with the real saved-resume list. */
const hrefOf = (r: ResumeListing) =>
  r.editorUrl ||
  (r.journey && !r.journey.complete && r.journey.source !== "import" ? `#/start/${r.id}` : `#/r/${r.id}`);
const editedOn = (r: ResumeListing) =>
  new Date(r.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function Landing({
  list,
  looks,
  store,
  startLook,
}: {
  list: ResumeListing[];
  looks: Record<string, string>;
  store: ResumeStore;
  startLook: (look: Template) => void | Promise<void>;
}) {
  const [showAll, setShowAll] = useState(false);
  // Every listed resume gets a distinct name: unnamed ones are "Untitled resume N", repeated names get " (2)", " (3)".
  const continueNames = new Map<string, string>();
  {
    const seen = new Map<string, number>();
    let untitled = 0;
    for (const r of list) {
      const named = r.name && !/^(My resume|Untitled resume)$/i.test(r.name);
      let label = named ? r.name : `Untitled resume ${++untitled}`;
      if (named) {
        const n = (seen.get(label) || 0) + 1;
        seen.set(label, n);
        if (n > 1) label = `${label} (${n})`;
      }
      continueNames.set(r.id, label);
    }
  }
  return (
    <div className="landing">
      <main className="landing-main">
        <div className="landing-hero">
          <div className="hero-copy">
            <p className="eyebrow">ATSHack resume builder</p>
            <h1>A clear resume, built around your experience.</h1>
            <p>
              Choose a look, write your story, and see your resume take shape.
            </p>
            <div className="landing-actions">
              <a className="bx-link-btn primary" href="#/start">
                Build my resume
              </a>
              <a className="bx-link-btn import-start" href="#/import">
                Upload my resume
              </a>
            </div>
            <p className="continue-now">
              {list[0] && (
                <a href={hrefOf(list[0])}>
                  <span>{"Continue: "}</span><strong>{continueNames.get(list[0].id)}</strong>
                  <span>, edited {editedOn(list[0])}</span>
                </a>
              )}
            </p>
            <p className="price-note">
              Single-column, text-based PDF and Word. Free to build.{" "}
              <span className="nowrap">$1 to download.</span>{" "}
              <span className="nowrap">No subscription.</span>
            </p>
          </div>
          <figure className="hero-resume">
            <figcaption>Sample</figcaption>
            <SamplePage look="atshack" accent="#0B1F3A" />
          </figure>
        </div>
        <ol className="landing-steps">
          <li>
            <span className="step-number">1</span>
            <strong>Choose a look</strong>
            <p>Choose from four single-column resume layouts.</p>
          </li>
          <li>
            <span className="step-number">2</span>
            <strong>Add your details</strong>
            <p>Add your contact details, experience, education, and skills.</p>
          </li>
          <li>
            <span className="step-number">3</span>
            <strong>Download your resume</strong>
            <p>Review your resume and download a text-based PDF or Word file.</p>
          </li>
        </ol>
        <h2 className="landing-looks-heading">Four looks, one column</h2>
        <p className="landing-looks-note">
          We check every look by reading the finished PDF and Word file back as plain text.
        </p>
        <div className="landing-looks" aria-label="Four resume looks">
          {builderTemplates.map((look) => (
            <figure key={look.id}>
              <button
                type="button"
                aria-label={`Build with ${look.name}`}
                onClick={() => void startLook(look.id)}
              >
                <SamplePage look={look.id} accent="#0B1F3A" />
              </button>
              <figcaption>
                {look.name}
                <LookFacts look={look.id} />
              </figcaption>
            </figure>
          ))}
        </div>
        {list.length > 0 && (
          <section className="continue-card" id="continue-resumes">
            <h2>Continue where you left off</h2>
            <SignInNudge store={store} />
            {!list.length && <p>Your saved resumes will appear here.</p>}
            <ul className="continue-list">
              {(showAll ? list : list.slice(0, 3)).map((r) => {
                const label = continueNames.get(r.id)!;
                return (
                  <li key={r.id}>
                    <a
                      className="continue-row"
                      aria-label={`${label}${r.editorUrl ? ", open in the editor" : ""}`}
                      href={hrefOf(r)}
                    >
                      <span className="continue-thumb" aria-hidden="true" />
                      <span className="continue-text">
                        <strong>{label}</strong>
                        <span>
                          {looks[r.id] || "Saved resume"} · edited{" "}
                          {editedOn(r)}
                        </span>
                      </span>
                      <span className="continue-open">Open</span>
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="continue-actions">
              {list.length > 3 && !showAll && (
                <button type="button" onClick={() => setShowAll(true)}>
                  See all
                </button>
              )}
              {list.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    location.hash = "/start";
                  }}
                >
                  Start a new one
                </button>
              )}
            </div>
          </section>
        )}
        <section className="landing-get">
          <h2>What you get for $1</h2>
          <ul>
            {benefits.map(({ title, text }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="landing-questions">
          <h2>Questions about the resume builder</h2>
          <div>
            {questions.map(({ q, a }) => (
              <div key={q} className="faq-item">
                <h3 className="faq-q">{q}</h3>
                <p className="faq-a">{a}</p>
              </div>
            ))}
          </div>
          <p>
            Want your resume rewritten for one job posting? <a href="/tailor/">Tailor it for $1</a>. Or{" "}
            <a href="/resume-grader.html">check it for free</a>, see <a href="/sample-resume.html">sample resumes</a>, or
            read <a href="/ats.html">what an ATS is</a>.
          </p>
        </section>
        <noscript>
          <p className="landing-noscript">
            The builder itself needs JavaScript. Turn it on in your browser to write your resume here.
          </p>
        </noscript>
        <section className="landing-closing">
          <h2>Put your experience on the page.</h2>
          <p>Start fresh or bring the resume you already have.</p>
          <div className="landing-actions">
            <a className="bx-link-btn primary" href="#/start">
              Build my resume
            </a>
            <a className="bx-link-btn on-dark" href="#/import">
              Upload my resume
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
