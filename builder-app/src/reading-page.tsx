import type { ResumeData } from "./vendor/schema/resume/data";
import { htmlToText, titleOf } from "./model";
import { normalizedDate } from "./render-dates";
/** Reflowed sheet: legible phone text while the full PDF remains available in the builder. */
export function ReadingPage({
  data,
  samples,
}: {
  data: ResumeData;
  samples: string[];
}) {
  const house = data.metadata.template === "atshack";
  const date = (value: string) => (house ? value : normalizedDate(value));
  const prose = (html: string) =>
    htmlToText(html)
      .split("\n")
      .filter(Boolean)
      .map((line, i) =>
        /^[-*] /.test(line) ? (
          <div className="reading-bullet" key={i}>
            <span>{data.metadata.template === "bold" ? "▪" : "•"}</span>
            <span>{line.slice(2)}</span>
          </div>
        ) : (
          <p key={i}>{line}</p>
        ),
      );
  return (
    <article
      className={`reading-page reading-${data.metadata.template}`}
      style={
        {
          "--reading-accent": data.metadata.design.colors.primary,
        } as React.CSSProperties
      }
      aria-label="Resume reading view"
    >
      <header data-sample={samples.includes("basics")}>
        <h1>{data.basics.name}</h1>
        {data.basics.headline && (
          <p className="reading-headline">{data.basics.headline}</p>
        )}
        <p className="reading-contact">
          {[
            data.basics.email,
            data.basics.phone,
            data.basics.location,
            data.basics.website.label || data.basics.website.url,
            ...data.basics.customFields.map((f) => f.text),
          ]
            .filter(Boolean)
            .map((value, i) => (
              <span key={i}>
                {i > 0 && (
                  <span
                    className="reading-contact-separator"
                    aria-hidden="true"
                  >
                    {house ? "|" : "·"}
                  </span>
                )}
                {value}
              </span>
            ))}
        </p>
      </header>
      {data.metadata.layout.pages[0].main.map((key) => {
        const section =
          key === "summary"
            ? data.summary
            : data.sections[key as keyof typeof data.sections] ||
              data.customSections.find((s) => s.id === key);
        if (!section || section.hidden) return null;
        const content =
          key === "summary"
            ? prose(data.summary.content)
            : "items" in section
              ? section.items
                  .filter(
                    (i) =>
                      !i.hidden &&
                      (key !== "skills" ||
                        ("keywords" in i &&
                          i.keywords.some((value) => value.trim()))),
                  )
                  .map((item) => {
                    const e = item as unknown as Record<
                      string,
                      string | string[]
                    >;
                    if (key === "experience")
                      return (
                        <div className="reading-entry" key={item.id}>
                          <strong>{e.position}</strong>
                          {house ? (
                            <p>
                              <em>
                                {[e.company, e.location, date(String(e.period))]
                                  .filter(Boolean)
                                  .join(" | ")}
                              </em>
                            </p>
                          ) : data.metadata.template === "bold" ? (
                            <p>
                              {[e.company, e.location]
                                .filter(Boolean)
                                .join(" · ")}
                              {e.period && (
                                <span className="reading-dates">
                                  {e.company || e.location ? " · " : ""}
                                  {date(String(e.period))}
                                </span>
                              )}
                            </p>
                          ) : (
                            <>
                              <div className="reading-row">
                                <span>{e.company}</span>
                                <span>{date(String(e.period))}</span>
                              </div>
                              <p>{e.location}</p>
                            </>
                          )}
                          {prose(String(e.description))}
                        </div>
                      );
                    if (key === "education")
                      return (
                        <div className="reading-entry" key={item.id}>
                          {house ? (
                            <>
                              <strong>{e.degree || e.area}</strong>
                              <p>
                                <em>
                                  {[e.school, date(String(e.period))]
                                    .filter(Boolean)
                                    .join(" | ")}
                                </em>
                              </p>
                              <p>
                                {[e.area, e.location, e.grade]
                                  .filter(Boolean)
                                  .join(" | ")}
                              </p>
                            </>
                          ) : (
                            <>
                              <div className="reading-row">
                                <strong>
                                  {[e.degree, e.area]
                                    .filter(Boolean)
                                    .join(", ")}
                                </strong>
                                <span>{date(String(e.period))}</span>
                              </div>
                              <p>
                                {[e.school, e.location, e.grade]
                                  .filter(Boolean)
                                  .join(" | ")}
                              </p>
                            </>
                          )}
                          {prose(String(e.description))}
                        </div>
                      );
                    if (key === "skills") {
                      const skills = Array.isArray(e.keywords)
                        ? e.keywords.filter((value) => value.trim())
                        : [];
                      return (
                        <p key={item.id}>
                          {!house &&
                          section.items.filter(
                            (i) =>
                              !i.hidden &&
                              "keywords" in i &&
                              i.keywords.some((value) => value.trim()),
                          ).length > 1 &&
                          skills.length
                            ? `${e.name}: `
                            : ""}
                          {skills.join(house ? " | " : ", ")}
                        </p>
                      );
                    }
                    return (
                      <div className="reading-entry" key={item.id}>
                        <strong>
                          {String(e.name || e.title || e.organization || "")}
                        </strong>
                        {e.period && <p>{date(String(e.period))}</p>}
                        {e.description
                          ? prose(String(e.description))
                          : e.content
                            ? prose(String(e.content))
                            : null}
                      </div>
                    );
                  })
              : null;
        if (Array.isArray(content) && !content.length) return null;
        return (
          <section key={key} data-sample={samples.includes(key)}>
            <h2>
              {house && key === "summary"
                ? "Professional Summary"
                : house && key === "experience"
                  ? "Professional Experience"
                  : titleOf(data, key)}
            </h2>
            {content}
          </section>
        );
      })}
    </article>
  );
}
