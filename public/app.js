import { createAuthorPanel } from "./author.js";
import { button, element, newTabLink } from "./dom.js";

const main = document.getElementById("feed");
const top = document.getElementById("top");
const titles = document.getElementById("titles");
const tabs = document.getElementById("tabs");
const end = document.getElementById("end");

const TABS = ["New", "Opened", "Done"];
const NOTE_DELAY_MS = 600;

const feeds = [
  { name: "Daily", path: "/entries.json", entries: [], days: [] },
  { name: "Space", path: "/space-entries.json", entries: [], days: [] },
];

let currentFeed = feeds[0];
let currentTab = "New";
let openAuthor;

async function getText(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.text();
}

// Parsed as local time: "2026-12-24" alone would be read as UTC and show the day before.
const dayName = (date) =>
  new Date(`${date}T00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** Sends one entry's changes in order, and keeps any that fail so they can be retried. */
function createSaver(url, showFailure) {
  let unsent = {};
  let sending = false;

  async function send() {
    if (sending || Object.keys(unsent).length === 0) return;
    sending = true;
    const changes = unsent;
    unsent = {};
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, ...changes }),
        keepalive: true,
      });
      if (!response.ok) throw new Error(`Saving returned ${response.status}`);
      showFailure(false);
    } catch (error) {
      console.error(error);
      unsent = { ...changes, ...unsent };
      showFailure(true);
      return;
    } finally {
      sending = false;
    }
    send();
  }

  return {
    send,
    add(changes) {
      unsent = { ...unsent, ...changes };
    },
    isIdle: () => !sending && Object.keys(unsent).length === 0,
  };
}

/** Space entries name their authors, who can be tapped. Daily entries only have a line of text. */
function source(details) {
  if (!details.authors) return [details.source];
  const names = details.authors.flatMap((name, index) => [
    index > 0 ? " and " : "",
    button(name, () => openAuthor(name, details), "author"),
  ]);
  return details.interest ? [...names, ` (${details.interest})`] : names;
}

function createEntry(details, saved = {}) {
  const state = { opened: Boolean(saved.opened_at), pick: saved.pick || "", note: saved.note || "" };
  let editing = false;
  let noteTimer;

  const retry = button("Not saved. Try again", () => saver.send());
  retry.hidden = true;
  const saver = createSaver(details.url, (failed) => (retry.hidden = !failed));

  const facts = [`${details.minutes} min ${details.format} · ${details.topic} · `, ...source(details)];
  if (details.published) facts.push(` · ${details.published}`);
  const opened = element("span", { className: "opened", textContent: "Opened · " });
  const link = newTabLink(details.url, details.title);
  const description = element("p", { textContent: details.description });
  const note = element("p", { className: "note" });
  const box = element("textarea", { value: state.note, maxLength: 5000, placeholder: "Why? A few words" });
  box.setAttribute("aria-label", `Note on ${details.title}`);

  const good = button("Good", () => rate("good"), "quiet");
  const notForMe = button("Not for me", () => rate("no"), "quiet");
  const editNote = button("", () => {
    editing = !editing;
    update();
    if (editing) box.focus();
  }, "quiet");

  const article = element(
    "article",
    {},
    element("p", { className: "meta" }, opened, ...facts),
    element("h3", {}, link),
    description,
    element("div", { className: "row" }, good, notForMe, editNote),
    note,
    box,
    retry,
  );

  function isIn(tab) {
    if (tab === "Done") return state.pick !== "";
    return state.pick === "" && (tab === "New" || state.opened);
  }

  function save(changes) {
    Object.assign(state, changes);
    saver.add(changes);
    saver.send();
    update();
    updateTabs();
  }

  /** Rating opens the note box but leaves the keyboard down. Tapping the same rating again clears it. */
  function rate(pick) {
    const cleared = state.pick === pick;
    editing = !cleared;
    save({ pick: cleared ? "" : pick });
  }

  function fitBox() {
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + 2}px`;
  }

  function update() {
    opened.hidden = !state.opened || state.pick !== "";
    good.setAttribute("aria-pressed", String(state.pick === "good"));
    notForMe.setAttribute("aria-pressed", String(state.pick === "no"));
    editNote.textContent = editing ? "Close note" : state.note ? "Edit note" : "Add note";
    note.textContent = state.note;
    note.hidden = editing || !state.note;
    box.hidden = !editing;
    if (editing) fitBox();
  }

  function markOpened() {
    if (!state.opened) save({ opened: true });
  }

  function status() {
    if (state.pick) return state.pick === "good" ? "Rated Good" : "Rated Not for me";
    return state.opened ? "Opened" : "Not opened yet";
  }

  link.addEventListener("click", markOpened);
  box.addEventListener("input", () => {
    state.note = box.value;
    saver.add({ note: box.value });
    clearTimeout(noteTimer);
    noteTimer = setTimeout(saver.send, NOTE_DELAY_MS);
    fitBox();
  });
  box.addEventListener("blur", saver.send);

  update();
  return {
    article,
    details,
    markOpened,
    status,
    note: () => state.note,
    isIn,
    hasUnsaved: () => !saver.isIdle(),
    showIn(tab) {
      editing = false;
      description.hidden = tab === "Done";
      article.hidden = !isIn(tab);
      update();
    },
  };
}

/** The counts change as entries are rated, but the entries themselves stay put until a tab is chosen. */
function updateTabs() {
  for (const tab of tabs.children) {
    const { name } = tab.dataset;
    tab.textContent = `${name} ${currentFeed.entries.filter((entry) => entry.isIn(name)).length}`;
    tab.setAttribute("aria-pressed", String(name === currentTab));
  }
}

function show(feed, tab) {
  currentFeed = feed;
  currentTab = tab;
  for (const entry of feed.entries) entry.showIn(tab);
  for (const { days } of feeds) {
    for (const day of days) day.hidden = !feed.days.includes(day) || !day.querySelector("article:not([hidden])");
  }
  for (const title of titles.querySelectorAll("button")) {
    title.setAttribute("aria-pressed", String(title.textContent === feed.name));
  }
  updateTabs();
  const isEmpty = !feed.entries.some((entry) => entry.isIn(tab));
  if (tab === "New") end.textContent = isEmpty ? "You're all caught up." : "That's everything.";
  else end.textContent = isEmpty ? "Nothing here yet." : "";
}

function createTab(name) {
  const tab = button(name, () => {
    show(currentFeed, name);
    scrollTo(0, 0);
  });
  tab.dataset.name = name;
  return tab;
}

function createTitle(feed) {
  return button(feed.name, () => {
    show(feed, "New");
    scrollTo(0, 0);
  });
}

function addDays(feed, savedByUrl) {
  for (const day of JSON.parse(feed.text)) {
    const dayEntries = day.entries.map((details) => createEntry(details, savedByUrl.get(details.url)));
    feed.entries.push(...dayEntries);
    feed.days.push(
      element("section", {}, element("h2", { textContent: dayName(day.date) }), ...dayEntries.map((e) => e.article)),
    );
  }
  main.append(...feed.days);
}

/** Hides the titles and tabs while scrolling down, and brings them back on the first scroll up. */
function hideTabsOnScrollDown() {
  let lastY = scrollY;
  addEventListener(
    "scroll",
    () => {
      // iPhones bounce past both ends of the page, which would look like a change of direction.
      const y = Math.min(Math.max(scrollY, 0), document.documentElement.scrollHeight - innerHeight);
      if (Math.abs(y - lastY) < 5) return;
      top.classList.toggle("away", y > lastY && y > top.offsetHeight * 2);
      lastY = y;
    },
    { passive: true },
  );
}

/** A tab or home-screen app can stay open for days, so look for new entries when it is shown again. */
function reloadWhenChanged() {
  document.addEventListener("visibilitychange", async () => {
    const hasUnsaved = feeds.some((feed) => feed.entries.some((entry) => entry.hasUnsaved()));
    if (document.visibilityState !== "visible" || hasUnsaved) return;
    try {
      const latest = await Promise.all(feeds.map((feed) => getText(feed.path)));
      if (latest.some((text, index) => text !== feeds[index].text)) location.reload();
    } catch (error) {
      console.error("Could not check for new entries", error);
    }
  });
}

try {
  const paths = ["/api/feedback", "/authors.json", ...feeds.map((feed) => feed.path)];
  const [feedbackText, authorsText, ...feedTexts] = await Promise.all(paths.map(getText));
  const savedByUrl = new Map(JSON.parse(feedbackText).map((saved) => [saved.url, saved]));
  feeds.forEach((feed, index) => {
    feed.text = feedTexts[index];
    addDays(feed, savedByUrl);
  });
  openAuthor = createAuthorPanel(JSON.parse(authorsText), feeds.flatMap((feed) => feed.entries));
  const dot = element("span", { textContent: "·", ariaHidden: "true" });
  titles.append(createTitle(feeds[0]), dot, createTitle(feeds[1]));
  tabs.append(...TABS.map(createTab));
  show(feeds[0], "New");
  hideTabsOnScrollDown();
  reloadWhenChanged();
} catch (error) {
  console.error(error);
  end.textContent = "The feed didn't load. Refresh to try again, or sign in again if it keeps failing.";
}
