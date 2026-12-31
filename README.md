# fenerbahcebelgium.be

Website and board portal of Belçika Fenerbahçeliler Derneği, the Belgian Fenerbahçe supporters' association. One Next.js app with Payload and Postgres, in TypeScript.

- `main` is live. For now it holds the coming soon page; every other address redirects to the home page.
- `development` is where the full site is built. It has its own address behind a shared password, with invented data only.

## Run locally

Needs Node.js 26, pnpm and a running Docker.

```bash
nvm use
pnpm install
pnpm dev
```

`pnpm dev` starts Postgres in Docker, creates `.env.local`, updates the database, loads fictional data the first time and starts the app:

| Address | What |
|---|---|
| http://localhost:3100 | The site. The invented member Deniz from `src/seed/data.ts` can sign in; the code appears in the terminal and in `.mail` |
| http://portal.localhost:3100 | The board portal. Sign in with an invented user from `src/seed/data.ts`; the code appears in the terminal and in `.mail` |

Browsers send every `.localhost` name to your own computer, so there is nothing to set up. If one does not, add `127.0.0.1 portal.localhost` to `/etc/hosts`.

## Commands

| Command | What |
|---|---|
| `pnpm check` | Everything: lint, types, unit tests, browser tests on a real build, known vulnerabilities. Also runs on every push |
| `pnpm board-user "Ad Soyad" adres@example.com` | Invites the first board user; later ones are invited from the portal |
| `pnpm db:reset` | Empties the local database and loads the fictional data again |
| `pnpm db:migration <name>` | Writes a database change after editing a collection. `pnpm dev` or `pnpm db:migrate` applies it |
| `pnpm generate` | Updates the Payload types and import map |

Run `pnpm exec playwright install chromium` once before the first `pnpm check`. The browser tests use their own port and database, so `pnpm dev` can keep running.

## Release

A push to `development` runs every check. When all pass and the repository variable `RELEASE_DEVELOPMENT` is `yes`, GitHub puts it online in its own Vercel project, never in the one of `main`: first the database changes, then the first menus and texts if there are none, then the site, then `pnpm test:online` against the real address.

| Where | Name | What |
|---|---|---|
| Vercel project | `DATABASE_URL`, `PAYLOAD_SECRET` | Secret. Never on your own computer |
| Vercel project | `SITE_URL`, `PORTAL_URL` | The two addresses |
| Vercel project, GitHub secret | `SITE_PASSWORD` | The shared password, at least 16 characters. Without it the site shows nothing online. `SITE_OPEN=yes` removes the gate at launch |
| Vercel project | `RESEND_API_KEY` | Secret, for sending only. Without it messages wait, and nobody can sign in to the portal |
| Vercel project | `R2_ACCOUNT_ID`, `R2_PUBLIC_URL` | Cloudflare R2: the account, and the public address of the bucket with photos of the site |
| Vercel project | `R2_PRIVATE_KEY_ID`, `R2_PRIVATE_SECRET`, `R2_PUBLIC_KEY_ID`, `R2_PUBLIC_SECRET` | One key per bucket, for that bucket only. The buckets are `fenerbahce-belgium-private` and `fenerbahce-belgium-public`, both with EU jurisdiction. Every release tries them first and stops when something is not right |
| Vercel project | `IDENTITY_KEY` | Secret, at least 32 characters. Seals identity numbers. Without it identity data cannot be entered online: leave it out until real applications open. Keep a copy in a safe place: without it the numbers can never be read again |
| Vercel project | `CRON_SECRET` | Secret, at least 16 characters. Vercel sends it with the hourly call that sends what could not be sent before and removes what may not be kept |
| Vercel project | `FIRST_BOARD_USER` | `Ad Soyad <adres@example.com>`. Each release invites this person as administrator, until someone has chosen a password. Can be removed after that |
| Vercel project | `MAIL_OPEN` | `yes` at launch. Until then only Board Users get mail, because the members are invented |
| GitHub secret | `VERCEL_TOKEN` | Lets GitHub release |
| GitHub variable | `ONLINE_URL` | The address of the site, for the test after a release |

## Folders

| Folder | What |
|---|---|
| `src/site`, `src/app/(site)` | The public site |
| `src/portal`, `src/app/(portal)` | The board portal, with the CMS on `/cms` and its API on `/api` |
| `src/shared` | Rules and data both need. Lint refuses imports between site and portal |
| `src/shared/roles`, `src/shared/access.ts` | Who may do what. A new collection uses `inArea(...)` |
| `src/shared/messages` | Every automatic message: first words, `queueMessage` to a person, `sendToBoardUser` for a code or link someone waits for |
| `src/shared/files`, `src/shared/identity` | Private photos and identity documents in storage, opened with links of one minute, and sealed identity numbers. On your own computer `.files` plays the storage |
| `src/shared/member-access` | How members sign in: codes and links by email, sessions, devices. The screens are in `src/site/member` |
| `src/shared/languages`, `src/shared/site-settings` | The four languages, and the fixed texts, colours and links the board manages in the CMS |
| `src/proxy.ts`, `src/shared/hosts.ts` | Which address serves what. Portal pages live in `src/app/(portal)/portal` and appear without `/portal` in the address |
| `src/seed` | Fictional data. Never real members |

## Rights

The name and logo belong to the association and may not be reused. The fonts Barlow Condensed and Inter have the SIL Open Font License, included in `src/fonts/`.
