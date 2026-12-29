# Have Claude pick the links every morning

A scheduled Claude task runs the prompt you tested. It needs a paid Claude plan, but no API key.

Scheduled tasks are a research preview, so the screens may have changed since I wrote this. The [Claude Code docs](https://code.claude.com/docs/en/routines) have the current steps.

Commit and push your rubric, sources and prompt before you start.

## 1. Deploy on every push

Claude pushes a file and never touches Cloudflare, so Cloudflare has to deploy by itself.

In the Cloudflare dashboard, open your Worker, then **Settings** > **Builds** > **Connect**, and choose your repo. Leave the deploy command as `npx wrangler deploy`. From now on, a push to `main` publishes the page.

## 2. Create the task

At [claude.ai/code/routines](https://claude.ai/code/routines), create a new task:

- **Prompt:** `Read feed/daily-task.md and follow it exactly.`
- **Trigger:** a daily schedule, a while before you want to read
- **Repository:** your copy of this repo
- **Cloud environment:** one whose network access allows the sites in `feed/sources.csv`. The default environment blocks most of them.
- **Connectors:** remove them all, because the task needs none

Select **Run now** to try it. You should get a new file in `entries/`, one in `rejected/` with the reasons other links were passed over, and a new day on your page.

If Claude pushed to a branch that starts with `claude/` instead of `main`, the page won't update. Merge that branch, and check that no branch protection rule blocks the task.

## Keeping it safe

The task reads pages from the open web, and a page can hold text written to trick an AI. So:

- It gets no Cloudflare or database credentials.
- Its environment only allows the sites you chose.
- Its instructions say to treat web pages as something to judge, never as instructions.
- The build checks every file before it goes live.

Your ratings never reach the task, and it never edits its own rules. You change those yourself, so the feed doesn't drift toward more of the same.

The task can still push to your repo, and a push goes live without a review. If that is too much trust, have it open a pull request instead: change step 9 in `feed/daily-task.md`.
