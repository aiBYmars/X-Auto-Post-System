# X News Bot

A simple automated news-to-X posting bot. It collects news from RSS feeds, uses Google Gemini AI to select the most newsworthy story and write a concise post, then publishes it to X using Playwright.

```
RSS Feeds → Filter Duplicates → Gemini Selects Story → Gemini Writes Post → Validate → Playwright Publishes → Wait → Repeat
```

## Requirements

- **Node.js** 18+ (for local development)
- **Docker Desktop** (for Docker deployment)
- **Google Gemini API key** — get one free at [aistudio.google.com](https://aistudio.google.com/apikey)

## Quick Start (Local Development)

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
```

Edit `.env` and add your Gemini API key:

```
GEMINI_API_KEY=your_api_key_here
```

### 3. Run in dry-run mode

```bash
npm start
```

This will:
- Fetch news from RSS feeds
- Ask Gemini to pick the best story
- Generate a post
- **NOT** open X or publish anything

Dry-run is the default mode. It's safe to run on your laptop.

## Bot Modes

### `dry-run` (default)

```
BOT_MODE=dry-run
```

Runs the full pipeline but **never publishes**. No browser is opened. Perfect for testing.

### `manual`

```
BOT_MODE=manual
```

Runs the pipeline, shows you the generated post, then asks for confirmation:

```
Publish this post? (y/n):
```

- `y` → publishes via Playwright
- `n` → skips

### `auto`

```
BOT_MODE=auto
```

Fully automatic. Generates posts and publishes without asking. **Use only on the RDP after first-time login.**

## Configuration

All settings are in `.env`:

| Variable | Default | Description |
|---|---|---|
| `GEMINI_API_KEY` | *(required)* | Your Google Gemini API key |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Gemini model to use |
| `BOT_MODE` | `dry-run` | `dry-run`, `manual`, or `auto` |
| `POST_INTERVAL_MINUTES` | `30` | Minutes between news scan cycles |

## 280-Character Limit

This bot enforces a **hard 280-character limit** at two levels:

1. **Application level**: validates post before sending to publisher
2. **Publisher level**: `twitter.js` independently validates before posting

If Gemini generates a post over 280 characters:
- It's sent back to Gemini for shortening (up to 2 attempts)
- If still too long, the post is **skipped entirely**
- A post over 280 characters will **never** reach X

## First-Time X Login

> ⚠️ **IMPORTANT**: Log into X **only on the RDP**, never on your laptop.

The bot uses a persistent browser profile. You only need to log in once:

1. Copy the project to your Windows RDP
2. Set `BOT_MODE=manual` or `BOT_MODE=auto` in `.env`
3. Start the bot (locally or via Docker)
4. Playwright opens Chromium and navigates to X
5. If not logged in, the bot waits up to 5 minutes
6. **Manually log into your X account** in the browser window
7. The bot detects the login and continues
8. The browser session is saved in `browser-data/`
9. Future runs reuse this session — no login needed

If X ever invalidates the session, simply log in again manually.

## Docker Deployment

### Build

```bash
docker compose build
```

### Start (background)

```bash
docker compose up -d
```

### View logs

```bash
docker compose logs -f
```

### Restart

```bash
docker compose restart
```

### Stop

```bash
docker compose down
```

### Important Docker Notes

- `data/` and `browser-data/` are mounted as persistent volumes
- Your `.env` file provides all configuration
- The container auto-restarts unless explicitly stopped
- No credentials are stored in the Docker image
- `shm_size: 1gb` is set for Chromium stability

## Deploying to RDP

Step-by-step:

1. Copy the entire project folder to the RDP
2. Install Docker Desktop on the RDP (if not installed)
3. Create `.env` from `.env.example` and add your Gemini API key
4. Set `BOT_MODE=manual` for the first run
5. Run `docker compose build`
6. Run `docker compose up` (without `-d`, so you see output)
7. Log into X when the browser opens
8. After successful login, stop with Ctrl+C
9. Set `BOT_MODE=auto` in `.env`
10. Run `docker compose up -d`
11. The bot now runs automatically in the background

## Project Structure

```
x-news-bot/
├── src/
│   ├── index.js      # Entry point, scheduler, cycle logic
│   ├── news.js       # RSS feed collection and filtering
│   ├── gemini.js     # Gemini AI story selection and post writing
│   ├── twitter.js    # Playwright publisher for X
│   └── utils.js      # Logging, validation, file I/O
├── tests/
│   └── test.js       # Basic tests
├── data/
│   └── posted.json   # Published article URL history
├── browser-data/     # Persistent Chromium profile (gitignored)
├── .env.example      # Environment variable template
├── .gitignore
├── package.json
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## News Sources

The bot uses these RSS feeds (configurable in `src/news.js`):

- BBC News (general + technology)
- TechCrunch
- Ars Technica
- The Verge
- Wired
- NPR News
- Hacker News

To add/remove feeds, edit the `RSS_FEEDS` array in `src/news.js`.

## How It Works

Each cycle:

1. **Fetch** articles from all RSS feeds
2. **Filter** out already-posted URLs, old articles, and duplicates
3. **Send** candidates to Gemini → it picks the best story (or says nothing is worth posting)
4. **Generate** a concise X post via Gemini (targeting 220–250 characters)
5. **Validate** the post (length, content quality)
6. **Publish** via Playwright (in manual/auto mode) or display only (dry-run)
7. **Record** the article URL to prevent re-posting
8. **Wait** for the configured interval, then repeat

## Running Tests

```bash
npm test
```

Tests cover: post validation, character limits (0, 280, 281), meta-language detection, file I/O, module loading, and feed configuration.

## Stopping the Bot

**Local**: Press `Ctrl+C` — the bot shuts down gracefully.

**Docker**: Run `docker compose down`

## License

MIT
