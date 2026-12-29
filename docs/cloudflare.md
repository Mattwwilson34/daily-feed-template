# Put the page on Cloudflare

This takes your copy of the repo to a live page that only you can open. You need [Node.js](https://nodejs.org/) 22.19 or newer and a [Cloudflare](https://dash.cloudflare.com/sign-up) account. The free plan is enough for one person, but setting up the login asks for payment details even on the free plan.

Your agent can run the commands. The dashboard steps are yours. Start in the repo's folder:

```sh
npm install
npm test
npx wrangler login
```

## 1. Create the database

```sh
npx wrangler d1 create daily-feed
```

This prints a `database_id`. Put it in `wrangler.jsonc`, in place of the zeros. If it offers to edit the file for you, say no, because the file already has an entry for the database.

Then create the table:

```sh
npx wrangler d1 migrations apply daily-feed --remote
```

## 2. Deploy

```sh
npm run deploy
```

This prints your page's address, which ends in `workers.dev`. Open it and you should see "This page is private." That is correct: the Worker refuses everyone until you finish the next step.

## 3. Add the login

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

## Later changes

Publish with `npm run deploy`. After adding a file to `migrations/`, apply it first, with the same command as in step 1.

Next: [test it with real links](../README.md#6-test-it-with-real-links).
