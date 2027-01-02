<div align="center">

# 👑 CODEX-MD

<img src="image/menu.jpg" alt="CODEX-MD" width="300" />

<br/>

![Version](https://img.shields.io/badge/Version-6.1.7-00C853?style=for-the-badge)
![Commands](https://img.shields.io/badge/Commands-187-1E88E5?style=for-the-badge)
![Node](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)
![DEX SHYAM TECH](https://img.shields.io/badge/DEX%20SHYAM%20TECH-Official-FFD700?style=for-the-badge)

</div>

A feature-rich, multi-session WhatsApp bot with a plugin system, group moderation, media utilities, localized responses, and an optional HTTP API.

> **Brand:** CODEX-MD · DEX SHYAM TECH
> **Commands:** 187 commands in 87 plugin files  
> **Session format:** configured non-empty session IDs must start with `DEX~`  
> **Footer:** Made by Dex Shyam Chaudhari · DEX SHYAM TECH

## Features

- Multi-session WhatsApp support.
- Plugin-based command architecture.
- Group moderation with anti-link, anti-spam, anti-word, warning, welcome, and goodbye tools.
- Media utilities, stickers, downloads, conversions, and QR tools.
- Optional API mode for sending messages and receiving webhook events.
- Localized responses in English, Spanish, French, Hindi, Bengali, Indonesian, Urdu, Turkish, Russian, Arabic, Malayalam, and Chinese.
- Deployment support for a VPS or compatible container platform.

## Requirements

Use **Node.js 20 or newer**, Git, FFmpeg, and Yarn. A valid WhatsApp session ID or access to the QR/pairing flow is required for a connected bot session.

## Quick start

```bash
git clone https://github.com/Dexsam07/CODEX-MD.git CODEX-MD
cd CODEX-MD
yarn install
```

Create `config.env` in the project root. Do not commit this file because it can contain credentials and session data.

```env
SESSION_ID=DEX~your_generated_session_id
PREFIX=.
STICKER_PACKNAME=dex
BOT_LANG=en
VPS=true
AUTO_UPDATE=true
ALWAYS_ONLINE=false
SEND_READ=false
```

The `SESSION_ID` value may be empty when using QR or pairing mode. When a value is configured, it must start with `DEX~` and contain a token after the prefix. Do not manually rename an old session token; generate a new compatible token instead.

## Session dashboard

Use the session dashboard for QR-code and phone-number pairing:

[Open CODEX MD session dashboard](https://dex-shyam.up.railway.app/session)

The dashboard is a separate web service. It is not the bot runtime itself, and its session generator must produce a token compatible with the `DEX~` format enforced by this repository.

## Run the bot

Run directly with Node.js:

```bash
yarn start
```

Run with PM2:

```bash
pm2 start . --name CODEX-MD --attach --time
pm2 save
```

Stop the process with:

```bash
pm2 stop CODEX-MD
```

## Configuration

The repository includes `config.env.example` and `config.json.example`. Copy the relevant example and replace every placeholder with your own values.

| Variable | Purpose |
|---|---|
| `SESSION_ID` | WhatsApp session token. A configured value must use the `DEX~` prefix. |
| `PREFIX` | Command prefix, for example `.`. |
| `SUDO` | Comma-separated owner numbers, including country code. |
| `BOT_LANG` | Response language code. |
| `STICKER_PACKNAME` | Sticker pack name and author. |
| `VPS` | Enables VPS-oriented behavior when set to `true`. |
| `AUTO_UPDATE` | Enables the repository update check. The configured branch is `master`. |
| `ALWAYS_ONLINE` | Keeps the bot presence online when supported. |
| `SEND_READ` | Controls read receipts. |
| `API_MODE` | `false` for bot only, `true` for bot plus API, or `only` for API only. |
| `API_KEY` | Secret required by API requests. |
| `API_PUBLIC_URL` | Public base URL used in media links. |
| `API_WEBHOOK_URL` | Optional URL receiving incoming-message webhooks. |

## Deploy on a hosting site (Railway / Heroku / Render / Koyeb)

> **⚠️ NOTICE — read this first**
>
> - Put your variables in the hosting site's **Variables / Config Vars / Environment** section only. **Never** write a real `SESSION_ID` inside GitHub, `index.js`, or any code file — anyone can then run your bot on your number.
> - Variable names must be spelled **exactly** as below, in capital letters: `SESSION_ID` works, `Session`, `SESSIONID` and `session_id` do not.
> - Write `true` in small letters, with no quotes and no spaces: `VPS=true` ✅ — `VPS="True"` ❌
> - One `SESSION_ID` can run in **only one place** at a time. Do not run the same session on Railway + a panel + Termux together, or the bot will keep disconnecting.
> - After adding or changing any variable, **redeploy / restart** the service, otherwise the old values keep running.
> - Free plans on most sites sleep after some idle time, so the bot goes offline. For a bot that must stay online 24×7, use a paid plan, a VPS, or a bot panel.

### Step 1 — Get your SESSION_ID

Open the session site, pair your WhatsApp number, and copy the session ID it gives you. It starts with `DEX~`:

[Open CODEX MD session dashboard](https://dex-shyam.up.railway.app/session)

### Step 2 — Add these variables on the hosting site

These are the variables every deployment needs. Copy the block, replace the example values with your own, and paste it where your hosting site asks for variables (see Step 3 for each site):

```env
SESSION_ID=DEX~your_generated_session_id
VPS=true
SUDO=639542842622
PREFIX=.
BOT_LANG=en
AUTO_UPDATE=true
```

| Variable | Required? | What to write |
|---|---|---|
| `SESSION_ID` | **Yes** | Your session ID from the session site. It must start with `DEX~`. |
| `VPS` | **Yes** on Railway / Render / panels | Always `true` (small letters). Without this the bot stops with a "Failed detect the Platform" error. |
| `SUDO` | Recommended | Owner number(s) with country code, no `+` and no spaces, for example `639542842622`. For more than one owner, separate with commas. |
| `DATABASE_URL` | Strongly recommended | A PostgreSQL connection URL. Without it, settings changed by commands (`.status`, `.delete`, toggles) are lost on every restart/redeploy. |
| `PREFIX` | Optional | Command prefix. Default is `.` |
| `BOT_LANG` | Optional | Bot language code, for example `en`, `hi`, `bn`, `ur`. |
| `AUTO_UPDATE` | Optional | `true` lets the bot update itself from this repo. |

Useful optional variables:

```env
VV=true
AUTO_STATUS_VIEW=true
STATUS_VIEW_EMOJI=💚
AREACT=💚
ALWAYS_ONLINE=false
SEND_READ=false
STICKER_PACKNAME=CODEX MD
```

- `VV=true` — needed so `.vv` can open view-once photo/video/voice messages.
- `AUTO_STATUS_VIEW` / `STATUS_VIEW_EMOJI` — auto status seen + react. Both are ON by default; set `AUTO_STATUS_VIEW=false` to turn status seen off, or `STATUS_VIEW_EMOJI=false` to turn only the react off. For more than one emoji, write them comma-separated, for example `💚,🔥`.
- `AREACT` — auto react on messages. Write an emoji list, or `false` to turn it off.

### Step 3 — Where to paste them, site by site

**Railway**
1. New Project → **Deploy from GitHub repo** → select `Dexsam07/CODEX-MD`.
2. Open the service → **Variables** tab → **New Variable**, or use the **RAW Editor** and paste the whole block above at once.
3. Add `SESSION_ID` and `VPS=true` first, then the rest.
4. For the database: **+ New → Database → PostgreSQL**, then in the bot service add `DATABASE_URL` referencing the Postgres service.
5. Click **Deploy** (or Redeploy) and watch **Deploy Logs** until the bot connects.

**Heroku**
1. Create a new app and connect this GitHub repo (the included `app.json` and `heroku.yml` are used automatically), or use the Heroku deploy button if one is shown.
2. App → **Settings → Config Vars → Reveal Config Vars** → add each variable there.
3. On Heroku, also add `HEROKU_APP_NAME` (your exact app name) and `HEROKU_API_KEY` (from your Heroku account settings) so `.setvar` and restart commands work. `VPS` is not needed on Heroku.
4. Add the **Heroku Postgres** add-on; it creates `DATABASE_URL` automatically.
5. Deploy the `master` branch and turn the **worker** dyno ON under **Resources**.

**Render**
1. New → **Background Worker** (recommended for a bot) → connect this GitHub repo. Docker is detected from the included `Dockerfile`.
2. Service → **Environment** → **Add Environment Variable**, or **Add from .env** and paste the whole block above.
3. `SESSION_ID` and `VPS=true` are compulsory. Optionally add `RENDER_NAME` (your service name) and `RENDER_API_KEY` so the bot can restart itself after `.setvar`.
4. Create a Render **PostgreSQL** database and copy its connection URL into `DATABASE_URL`.
5. Note: Render's free web services sleep after about 15 minutes idle, so a free deploy will not stay online 24×7.

**Koyeb**
1. Create a service from this GitHub repo (Dockerfile build).
2. Service → **Environment variables** → add `SESSION_ID`, `KOYEB=true`, `KOYEB_NAME` (your service name) and `KOYEB_API` (your Koyeb API token).
3. Add a PostgreSQL database and set `DATABASE_URL`.
4. Deploy and check the logs until the bot connects.

**Panel / Katabump / bot-hosting type sites**
- If the panel asks for a startup file or clones the repo for you, set the same variables in the panel's **Variables / Environment** page: `SESSION_ID`, `VPS=true`, `SUDO`, and `DATABASE_URL` if you have one.
- If the panel has no variables page, create a `config.env` file in the bot folder with the block above. Never upload that file to GitHub.

### Common problems

| Problem | Fix |
|---|---|
| `Failed detect the Platform` | `VPS` variable is missing or wrong. Add `VPS=true` (small `true`, no quotes), then redeploy. On Heroku, check `HEROKU_APP_NAME` + `HEROKU_API_KEY` instead. |
| QR code shows in logs again and again | `SESSION_ID` is missing, empty, or expired. Generate a fresh one from the session site and update the variable. |
| Bot connects, then disconnects again and again | The same `SESSION_ID` is running somewhere else too. Stop the other copy, or generate a new session ID. |
| Settings reset after every restart | No `DATABASE_URL`. Add a PostgreSQL database as shown above. |
| Commands work in groups but not in private chat | Old/expired session. Remove the linked device in WhatsApp → Linked Devices, generate a fresh `SESSION_ID`, and redeploy. |
| `.vv` does not open view-once | Add `VV=true`, redeploy, and test with a view-once sent from **another** number. |

## API mode

Set the following values to enable the optional API:

```env
API_MODE=true
API_KEY=replace_with_a_long_random_secret
PORT=3000
API_PUBLIC_URL=https://bot.example.com
API_WEBHOOK_URL=https://your-app.example.com/webhook
```

Every API request must include the configured key:

```text
x-api-key: replace_with_a_long_random_secret
```

The API supports sending messages, listing sessions, downloading recently received media, and forwarding incoming messages to a webhook. The exact endpoint behavior is implemented in the current source under `lib/` and should be tested in the deployment environment before production use.

## Supported languages

Set `BOT_LANG` to one of these values:

| Code | Language |
|---|---|
| `en` | English |
| `es` | Spanish |
| `fr` | French |
| `hi` | Hindi |
| `bn` | Bengali |
| `id` | Indonesian |
| `ur` | Urdu |
| `tr` | Turkish |
| `ru` | Russian |
| `ar` | Arabic |
| `ml` | Malayalam |
| `zh` | Chinese |

## Deployment on Ubuntu VPS

Install system dependencies:

```bash
sudo apt update
sudo apt install -y git ffmpeg curl
```

Install Node.js 20 or newer, then install Yarn and PM2:

```bash
sudo npm install -g yarn pm2
```

Clone and install CODEX MD:

```bash
git clone https://github.com/Dexsam07/CODEX-MD.git CODEX-MD
cd CODEX-MD
yarn install
```

Create `config.env`, set a valid `DEX~...` session ID and the required environment variables, then start the process:

```bash
pm2 start . --name CODEX-MD --time
pm2 save
```

## Docker

The included `Dockerfile` uses the project repository as its build source and runs `yarn install` before starting the bot. Review the base image and set all secrets through the deployment platform rather than committing them to the repository.

## Safety notes

Never publish `config.env`, a real `SESSION_ID`, API keys, cookies, or owner phone numbers. Use a private deployment for testing and rotate any credential that is accidentally exposed. The `news` and URL-based `qr` plugins depend on their configured HTTP endpoints; verify that those endpoints return the expected JSON or image response before enabling those commands in production.

## Repository

- GitHub: [Dexsam07/CODEX-MD](https://github.com/Dexsam07/CODEX-MD)
- Default branch: `master`
- Session dashboard: [dex-shyam.up.railway.app](https://dex-shyam.up.railway.app/session)

## Credits

CODEX MD includes community libraries and ideas from the WhatsApp bot ecosystem, including WhatsAsena and Baileys. See `package.json` and the source headers for dependency details.

**Made by Dex Shyam Chaudhari · DEX SHYAM TECH**

---

## 📱 Community & Contact

<p align="center">
  <a href="https://whatsapp.com/channel/0029VbBgXTsKwqSKZKy38w2o"><img src="https://img.shields.io/badge/Join-WhatsApp%20Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp Channel"/></a>
  <a href="https://wa.me/639542842622"><img src="https://img.shields.io/badge/Contact-%2B63%20954%20284%202622-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Contact"/></a>
</p>

<div align="center"><b>© 2026 DEX SHYAM TECH</b> · Developed by <b>Dex Shyam Chaudhari</b></div>

## Security notes (P0)

- Remote plugin install/remove (`.plugin`, `.remove`) sirf bot owner (fromMe) kar sakta hai.
- `Dockerfile` isi repo ka local code `COPY` karke deploy karta hai — build time par koi dusra repo clone nahi hota.
