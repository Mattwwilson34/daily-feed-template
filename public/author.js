/** The panel that slides up when an author is tapped, and the full page it leads to. */

import { button, element, newTabLink } from "./dom.js";

const NOTHING_FOUND = { "not found": "No example found yet", "no writing to check": "No writing to check" };

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const siteName = (url) => new URL(url).hostname.replace(/^www\./, "");

function section(title, ...content) {
  return element("section", {}, element("h3", { textContent: title }), ...content);
}

function facts(rows) {
  const list = element("dl", {});
  for (const [name, ...value] of rows) {
    list.append(element("div", {}, element("dt", { textContent: name }), element("dd", {}, ...value)));
  }
  return list;
}

function tie(author) {
  const label = element("strong", { textContent: capitalize(author.tie) });
  const parts = [label, author.tieEvidence ? `. ${author.tieEvidence}` : "."];
  for (const url of author.tieSources) parts.push(" ", newTabLink(url, siteName(url)));
  if (author.tie === "none found") {
    parts.push(element("span", { className: "checked", textContent: `Checked: ${author.tieChecked}.` }));
  }
  return parts;
}

function record(author) {
  const camp = capitalize(author.camp) + (author.campNote ? `. ${author.campNote}.` : "");
  const onRecord = [
    ["Interests", author.interests],
    ["Effective altruism", ...tie(author)],
  ];
  if (author.site) onRecord.push(["Site", newTabLink(author.site, siteName(author.site))]);
  return [
    section("On record", facts(onRecord)),
    section(
      "Our reading",
      facts([
        ["Camp", camp],
        ["Leaning", capitalize(author.leaning)],
        ["Experience", author.experience],
        ["Owns mistakes", NOTHING_FOUND[author.mistakes] ?? capitalize(author.mistakes)],
        ["Access", capitalize(author.access)],
      ]),
    ),
  ];
}

function piece(entry) {
  const { details } = entry;
  const facts = [`${details.minutes} min ${details.format}`, details.topic, details.published];
  const status = element("span", { textContent: entry.status() });
  const link = newTabLink(details.url, details.title);
  link.addEventListener("click", () => {
    entry.markOpened();
    status.textContent = entry.status();
  });
  const note = element("p", { className: "note", textContent: entry.note(), hidden: !entry.note() });
  return element(
    "article",
    {},
    element("p", { className: "meta" }, [...facts.filter(Boolean), ""].join(" · "), status),
    element("h3", {}, link),
    element("p", { textContent: details.context }),
    note,
  );
}

function links(items) {
  const list = element("ul", { className: "links" });
  for (const { kind, title, url, about } of items) {
    const facts = [kind === "newsletter" ? "" : `${capitalize(kind)}.`, about].filter(Boolean).join(" ");
    list.append(element("li", {}, newTabLink(url, title), element("p", { className: "meta", textContent: facts })));
  }
  return list;
}

/** Suggestions can run to dozens, so they stay folded until asked for. */
function otherWork({ made, suggests }) {
  const parts = [];
  if (made.length > 0) parts.push(element("h2", { className: "pieces", textContent: "Also by them" }), links(made));
  if (suggests.length > 0) {
    const summary = element("summary", { textContent: `What they suggest (${suggests.length})` });
    parts.push(element("details", {}, summary, links(suggests)));
  }
  return parts;
}

/** The page gets its own step in the browser's history, so the phone's back gesture returns to the feed. */
export function createAuthorPanel(authors, entries) {
  const dialog = element("dialog", { id: "author" });
  dialog.setAttribute("aria-labelledby", "author-name");
  document.body.append(dialog);
  if (history.state?.authorPage) history.replaceState(null, "");

  // Only the space around the panel belongs to the dialog itself, so a tap there closes it.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    if (history.state?.authorPage) history.back();
  });
  addEventListener("popstate", () => dialog.close());

  function showPage(name) {
    const heading = element("h2", { id: "author-name", textContent: name, tabIndex: -1 });
    const pieces = entries.filter((entry) => entry.details.authors?.includes(name));
    dialog.className = "page";
    dialog.replaceChildren(
      element(
        "div",
        { className: "sheet" },
        button("Back to the feed", () => dialog.close(), "link"),
        heading,
        element("p", { textContent: authors[name].who }),
        ...record(authors[name]),
        element("h2", { className: "pieces", textContent: "In your feed" }),
        ...pieces.map(piece),
        ...otherWork(authors[name]),
      ),
    );
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
    history.pushState({ authorPage: true }, "");
  }

  return function open(name, details) {
    const author = authors[name];
    const heading = element("h2", { id: "author-name", textContent: name, tabIndex: -1 });
    dialog.className = "";
    dialog.replaceChildren(
      element(
        "div",
        { className: "sheet" },
        element("header", {}, heading, button("Close", () => dialog.close(), "link")),
        element("p", { textContent: author.who }),
        section("On this piece", element("p", { textContent: details.context })),
        button("See everything by them in your feed", () => showPage(name), "wide"),
        ...record(author),
      ),
    );
    dialog.showModal();
    dialog.scrollTop = 0;
    heading.focus({ preventScroll: true });
  };
}
