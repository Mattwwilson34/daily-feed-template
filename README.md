# daily-feed

A private reading page that gives me up to seven links a day worth learning from, then stops. Each morning an AI agent picks them, using rules I wrote and sites I trust. I open the page on my phone, read a few, and rate each one "Good" or "Not for me".

This repo is a template for building your own. It holds the code, example rules and a few made-up links. My real feed is not in it, and there is no demo site.

## Read this first

**This project was fully vibe coded.** An AI agent wrote the code, and I steered: I decided what to build, tried it and asked for changes. I suggest you build yours the same way: it's simpler to have an agent read this repo and adapt it than to do it by hand. The steps below give you the prompts.

**The data storage is quick and dirty.** I chose SQLite, CSV files and JSON files because they were fast to set up for one user. Please don't treat them as a model for infrastructure you need to sustain or maintain:

- The CSV files have no types and no links between tables.
- Every new day of links is a commit and a deploy.
- Ratings are saved by link in one table with no history. If a link changes, its rating is lost.
- There are only a few tests, and none for the page itself.

For something that has to last, or that has more than one user, I'd start with one real database for everything, a proper way to add and edit entries, and far more tests.

## The path, start to finish

This is largely how I built mine. Most of the work was deciding what I wanted, not code.

1. [Have your agent review this repo](#1-have-your-agent-review-this-repo)
2. [Decide what you want to see](#2-decide-what-you-want-to-see)
3. [Write a basic rubric](#3-write-a-basic-rubric)
4. [List the sites you trust](#4-list-the-sites-you-trust)
5. [Put the page online](#5-put-the-page-online)
6. [Test it with real links](#6-test-it-with-real-links)
7. [Have it run every morning](#7-have-it-run-every-morning)
8. [Rate, then adjust](#8-rate-then-adjust)

I used Claude Code. Another coding agent that can read files and browse the web should work for the building steps.

### 1. Have your agent review this repo

On GitHub, select **Use this template**, then **Create a new repository**. Make yours **private**, because it will hold your email address and what you read. Clone it, open your agent in its folder, and ask:

> Review this repo and explain how it works, from a day's file of links to the page on my phone. Then tell me what I need to decide before making it my own. Don't change anything yet.

### 2. Decide what you want to see

Settle what the feed is for before touching the code: which topics, how many links a day, and what each link should tell you. Mine shows a title, source, topic, format, reading time and a short description.

> Interview me about what I want from this feed, one question at a time: topics, how many links a day, and what to show for each one. Then list what would have to change in this repo.

### 3. Write a basic rubric

The rubric says what makes a link worth your time. Mine is in [feed/rubric.md](feed/rubric.md), trimmed down as an example. It has a few rules every link must pass, what ranks higher or lower, and the mix of topics for a day.

> Help me rewrite feed/rubric.md for the topics I chose. Keep it to one page. Ask me for a few articles I loved and a few I didn't, and work the rules out from those.

Keep it basic. You'll fix it once you've seen what it picks.

### 4. List the sites you trust

[feed/sources.csv](feed/sources.csv) has one row for each site, with its topic, address, feed and anything worth knowing. The agent picks only from this list, so it matters as much as the rubric.

> Suggest sites for feed/sources.csv that fit my rubric. Open each one, check that its feed works, and tell me why it belongs. Add only the ones I approve.

[feed/source-rubric.md](feed/source-rubric.md) is an example of how to judge a site or an author.

### 5. Put the page online

The page runs on Cloudflare, behind a login that lets in only you. Follow [docs/cloudflare.md](docs/cloudflare.md). You finish with a private page showing the made-up links.

### 6. Test it with real links

[feed/daily-task.md](feed/daily-task.md) is the prompt that picks a day's links. It covers the steps, the file format and the safety rules. Try it by hand before you automate anything:

> Delete the sample files in entries, space-entries and rejected. Then follow feed/daily-task.md, but stop before you commit. Show me what you picked, what you rejected and why.

Read the picks. When one is wrong, work out whether the rubric, the sites or the prompt let it through, fix that, and run it again. When you're happy, publish with `npm run deploy` and read it on your phone.

### 7. Have it run every morning

Once you trust the picks, put the same prompt on a schedule. Each morning the agent reads your rules, looks through your sites, writes the day's file and pushes it, and the page updates. Follow [docs/schedule.md](docs/schedule.md).

The build checks every file first. If a field is missing, or a link was already used on another day, nothing is deployed and the last good page stays up.

### 8. Rate, then adjust

Rate what you read, and say why in the note. Every couple of weeks, go over the ratings with your agent:

> Run `npx wrangler d1 execute daily-feed --remote --command "SELECT url, pick, note FROM feedback"` and suggest changes to feed/rubric.md and feed/sources.csv. Don't change either until I agree.

## How it works

```mermaid
flowchart LR
  R["Your rules and trusted sites"] --> A["Agent, every morning"]
  A -->|"writes a day's file"| B["Git repo"]
  B -->|"deploy"| C["Cloudflare Worker"]
  D["Cloudflare Access"] -->|"checks your login"| C
  C -->|"shows the page"| E["Your phone"]
  C <-->|"ratings and notes"| F["D1 database"]
```

| Part | What it does | Where |
| --- | --- | --- |
| Rules | The rubric, the trusted sites and the prompt | `feed/` |
| Entries | One JSON file for each day | `entries/` |
| Build | Checks every file, and stops the deploy if one is wrong | `scripts/` |
| Page | Plain HTML, CSS and JavaScript, with no framework | `public/` |
| Worker | Checks who you are, serves the page and saves ratings | `src/` |
| D1 | Cloudflare's hosted SQLite, for ratings and notes | `migrations/` |
| Access | Cloudflare's login page, in front of everything | Cloudflare dashboard |

## Optional: a second feed

I added a second feed later, for one subject I wanted to follow closely. The example here is called "Space". The daily prompt ignores it, so it stays empty until you add files to `space-entries/`.

Its entries need two more fields:

- `authors`: a list of names, each spelled exactly as in `database/authors.csv`
- `context`: what to keep in mind about the author when reading the piece

Tapping an author's name opens their record, from `database/authors.csv` and `database/resources.csv`. The author here is made up. If you add notes on real people, keep your copy private.

To rename the feed or remove it, ask your agent.

## License

[MIT](LICENSE). Use it however you like. It comes with no warranty and no promise of support.
