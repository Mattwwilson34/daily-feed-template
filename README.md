# daily-feed

A private reading page that gives me up to seven links a day worth learning from, then stops. I open it on my phone, read a few, and rate each one "Good" or "Not for me".

This repo is a template for building your own. It holds the code and a few made-up samples. My real feed, ratings and settings are not in it, and there is no demo site.

You can build it two ways:

- **[Version 1, without AI](#version-1-without-ai):** you pick the links and write them in a file.
- **[Version 2, with AI](#version-2-with-ai):** Claude picks the links each morning, using rules you write.

Version 2 adds one scheduled task to version 1, so start with version 1 either way.

## Read this first

**This project was fully vibe coded.** Claude wrote the code, and I steered: I decided what to build, tried it and asked for changes.

**The data storage is quick and dirty.** I chose SQLite, CSV files and JSON files because they were fast to set up for one user. Please don't treat them as a model for infrastructure you need to sustain or maintain:

- The CSV files have no types and no links between tables. A misspelled name is only caught when the site is built.
- Every new day of links is a commit and a deploy.
- Ratings are saved by link in one table with no history. If a link changes, its rating is lost.
- There are only a few tests, and none for the page itself.

For something that has to last, or that has more than one user, I'd start with one real database for everything, a proper way to add and edit entries, and far more tests.

## How it works

```mermaid
flowchart LR
  A["You, or Claude"] -->|"writes a day's file"| B["Git repo"]
  B -->|"wrangler deploy"| C["Cloudflare Worker"]
  D["Cloudflare Access"] -->|"checks your login"| C
  C -->|"shows the page"| E["Your phone"]
  C <-->|"ratings and notes"| F["D1 database"]
```

| Part | What it does | Where |
| --- | --- | --- |
| Entries | One JSON file for each day | `entries/` |
| Build | Checks every file, and stops the deploy if one is wrong | `scripts/` |
| Page | Plain HTML, CSS and JavaScript, with no framework | `public/` |
| Worker | Checks who you are, serves the page and saves ratings | `src/` |
| D1 | Cloudflare's hosted SQLite, for ratings and notes | `migrations/` |
| Access | Cloudflare's login page, in front of everything | Cloudflare dashboard |

The page also has a second feed, titled "AI". That is a feed *about* AI, not one picked by AI, and you can leave it empty. See [The second feed](#the-second-feed).

## Version 1, without AI

You need:

- [Node.js](https://nodejs.org/) 22.19 or newer
- A [Cloudflare](https://dash.cloudflare.com/sign-up) account. The free plan is enough for one person, but setting up the login asks for payment details even on the free plan.
- A GitHub account

### 1. Make your copy

On GitHub, select **Use this template**, then **Create a new repository**. Make yours **private**, because it will hold your email address and what you read.

Clone it, then run this in its folder:

```sh
npm install
npm test
npx wrangler login
```

### 2. Create the database

```sh
npx wrangler d1 create daily-feed
```

This prints a `database_id`. Put it in `wrangler.jsonc`, in place of the zeros. If it offers to edit the file for you, say no, because the file already has an entry for the database.

Then create the table:

```sh
npx wrangler d1 migrations apply daily-feed --remote
```

### 3. Deploy

```sh
npm run deploy
```

This prints your page's address, which ends in `workers.dev`. Open it and you should see "This page is private." That is correct: the Worker refuses everyone until you finish the next step.

### 4. Add the login

1. If you haven't used Zero Trust on Cloudflare before, [set it up](https://developers.cloudflare.com/cloudflare-one/setup/). You choose a team name here.
2. In the Cloudflare dashboard, open **Workers & Pages**, select `daily-feed`, then the **Access** tab.
3. Select **Protect this Worker behind Access**, then **All traffic**.
4. For the policy, choose **Cloudflare account**, so only members of your account can sign in. Select **Apply Access**.
5. Go to **Zero Trust** > **Access controls** > **Applications** and edit the new application. Under **Additional settings**, copy the **Application Audience (AUD) Tag**.

Fill in the three settings in `wrangler.jsonc`:

| Setting | Value |
| --- | --- |
| `OWNER_EMAIL` | The email you sign in to Cloudflare with |
| `ACCESS_TEAM_URL` | `https://<your team name>.cloudflareaccess.com`, with no slash at the end |
| `ACCESS_AUD` | The tag you copied |

Deploy again with `npm run deploy`, then open the page. After you sign in, you should see the sample entries.

If it still says "This page is private.", one of the three settings doesn't match. Run `npx wrangler tail` and reload the page: a wrong team URL or tag shows as "Refused an Access token". If nothing shows, check the email.

### 5. Add your own links

Delete the samples:

```sh
rm entries/*.json ai-entries/*.json rejected/*.json
```

Then add a file named for the day, such as `entries/2026-01-06.json`, with one to seven links:

```json
[
  {
    "title": "Hydraulic ram",
    "url": "https://en.wikipedia.org/wiki/Hydraulic_ram",
    "source": "Wikipedia",
    "topic": "Mechanical engineering",
    "format": "article",
    "minutes": 9,
    "description": "Why this is worth opening, in a sentence or two."
  }
]
```

Every field shown is required. You can also add `published`, such as `"Jan 6, 2026"`.

Check the files, then publish:

```sh
node scripts/build-entries.ts
npm run deploy
```

If a field is missing, or a link was already used on another day, the build says which one and nothing is deployed. The last good page stays up.

Commit and push your changes too, so your links are backed up.

That is the whole feature. You can stop here.

## Version 2, with AI

A scheduled Claude task does the picking. Each morning it reads your rules, looks through your sources, writes the day's file and pushes it. It needs a paid Claude plan, but no API key.

Scheduled tasks are a research preview, so the screens may have changed since I wrote this. The [Claude Code docs](https://code.claude.com/docs/en/routines) have the current steps.

### 1. Deploy on every push

Claude pushes a file and never touches Cloudflare, so Cloudflare has to deploy by itself.

In the Cloudflare dashboard, open your Worker, then **Settings** > **Builds** > **Connect**, and choose your repo. Leave the deploy command as `npx wrangler deploy`. From now on, a push to `main` publishes the page.

### 2. Write your rules

These three files are the prompt. Mine are left in as examples, so change them to suit you:

| File | What it says |
| --- | --- |
| `feed/rubric.md` | What makes a good link, and the mix of topics for a day |
| `feed/sources.md` | The only sites Claude may fetch from |
| `feed/daily-task.md` | The steps to follow, the file format and the safety rules |

Commit and push them.

### 3. Create the task

At [claude.ai/code/routines](https://claude.ai/code/routines), create a new task:

- **Prompt:** `Read feed/daily-task.md and follow it exactly.`
- **Trigger:** a daily schedule, a while before you want to read
- **Repository:** your copy of this repo
- **Cloud environment:** one whose network access allows the sites in `feed/sources.md`. The default environment blocks most of them.
- **Connectors:** remove them all, because the task needs none

Select **Run now** to try it. You should get a new file in `entries/`, one in `rejected/` with the reasons other links were passed over, and a new day on your page.

If Claude pushed to a branch that starts with `claude/` instead of `main`, the page won't update. Merge that branch, and check that no branch protection rule blocks the task.

### 4. Tune it

Rate what you read, and say why in the note. Every couple of weeks, look at the ratings:

```sh
npx wrangler d1 execute daily-feed --remote --command "SELECT url, pick, note FROM feedback"
```

Then change `feed/rubric.md` yourself. The task never sees your ratings and never edits its own rules. I kept it that way on purpose, so the feed doesn't drift toward more of the same.

### Keeping it safe

The task reads pages from the open web, and a page can hold text written to trick an AI. So:

- It gets no Cloudflare or database credentials.
- Its environment only allows the sites you chose.
- Its instructions say to treat web pages as something to judge, never as instructions.
- The build checks every file before it goes live.

The task can still push to your repo, and a push goes live without a review. If that is too much trust, have it open a pull request instead: change step 9 in `feed/daily-task.md`.

## The second feed

The "AI" title shows a separate feed I use for learning about AI. I add its entries by hand, and the scheduled task ignores it. To leave it empty, don't add files to `ai-entries/`.

To use it, each entry in `ai-entries/` needs two more fields:

- `authors`: a list of names, each spelled exactly as in `database/candidates.csv`
- `context`: what to keep in mind about the author when reading the piece

Tapping an author's name opens their record, which comes from `database/candidates.csv` and `database/resources.csv`. [feed/ai-rubric.md](feed/ai-rubric.md) explains the labels. The author in this repo is made up. If you fill in real people, keep your copy private, because the labels are your opinions about them.

## Making it your own

| To change | Edit |
| --- | --- |
| Colors, text size and layout | `public/styles.css` |
| How an entry looks, or the rating buttons | `public/app.js` |
| The most links allowed in a day | `scripts/build-entries.ts` |
| Which fields an entry must have | `scripts/entries.ts` |
| What gets saved with a rating | `src/feedback.ts`, and a new file in `migrations/` |

After adding a file to `migrations/`, apply it before you deploy, with the same command as in [step 2](#2-create-the-database).

## License

[MIT](LICENSE). Use it however you like. It comes with no warranty and no promise of support.
