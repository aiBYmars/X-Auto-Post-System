# AI-Powered News Intelligence & X Content Generation System

An AI-powered news aggregation and content generation system built with Node.js, Google Gemini API, RSS feeds and Docker.

The system collects news from multiple international sources, filters previously processed articles, uses Google Gemini to identify important developments, and generates concise, source-attributed posts suitable for X.

The project demonstrates practical applications of AI integration, content automation, RSS processing, data filtering and software testing.

## System Architecture

The following diagram illustrates the complete news-processing pipeline and its components.

![X News Bot System Architecture](assets/screenshots/x-news-bot-architecture.png)

## Project Overview

The application follows an automated news intelligence pipeline:

```text
       56 CONFIGURED RSS SOURCES
                  |
                  v
          NEWS COLLECTION
                  |
                  v
        ARTICLE PROCESSING
                  |
                  v
       DUPLICATE & OLD NEWS FILTER
                  |
                  v
          GEMINI AI ANALYSIS
                  |
                  v
        IMPORTANT STORY SELECTION
                  |
                  v
          AI CONTENT GENERATION
                  |
                  v
        CONTENT VALIDATION
                  |
                  v
          X-READY POST DRAFT
                  |
                  v
             DRY RUN
```

## Key Features

### 1. Multi-Source News Aggregation
- Collects news using RSS feeds.
- Includes 56 configured news sources.
- Covers international affairs, technology, business, science and more.
- Handles individual feed failures without stopping the entire collection process.

### 2. AI-Powered News Selection
- Integrates Google's Gemini API.
- Evaluates candidate articles.
- Prioritizes significant and newsworthy developments.
- Can reject stories that do not meet the selection criteria.

### 3. AI Content Generation
- Generates concise, readable X-ready posts.
- Includes source attribution.
- Avoids unnecessary hashtags and generic AI wording.
- Uses factual information from the selected news story.

### 4. Content Validation
- Enforces X's 280-character limit.
- Checks generated content before accepting it.
- Targets approximately 270–275 characters where appropriate.
- Rejects empty, excessively short or unsuitable generated content.

### 5. Duplicate Prevention
- Maintains a local history of processed article URLs.
- Filters previously recorded articles.
- Helps prevent repeated coverage of the same story.

### 6. Docker Support
- Includes a Dockerfile and Docker Compose configuration.
- Supports containerized deployment.
- Separates application configuration from source code.

### 7. Automated Testing
Includes tests for:
- Post validation.
- Character-limit boundaries.
- Duplicate URL handling.
- Environment configuration.
- Module imports.
- RSS feed configuration.

**Latest local test result: 26 passed, 0 failed.**

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Application logic and execution |
| JavaScript | Core development language |
| Google Gemini API | AI-powered news selection and writing |
| RSS Parser | News feed collection |
| Playwright | Legacy browser-publishing prototype |
| Docker | Containerization |
| Git & GitHub | Version control and source management |

## How It Works

Each news-processing cycle follows these steps:

1. Fetch articles from the configured RSS sources.
2. Filter previously processed URLs and older articles.
3. Send eligible articles to Gemini for story selection.
4. Ask Gemini to generate an X-ready post.
5. Validate the generated text and character count.
6. Display the completed draft in dry-run mode.
7. Maintain article-processing history.
8. Wait for the next configured scan cycle.

## Project Demonstration

The project has been tested locally using Gemini API integration and real RSS feeds.

Example results from a successful demonstration:

| Operation | Result |
|---|---:|
| Configured RSS sources | 56 |
| Articles collected | 557 |
| New articles after filtering | 30 |
| AI story selection | Successful |
| AI post generation | Successful |
| Generated post length | 275 characters |
| Post validation | Passed |
| Automated tests | 26 passed, 0 failed |

RSS feed availability varies depending on the providers and network conditions.

## Getting Started

### Requirements

- Node.js 18 or newer.
- npm.
- Google Gemini API key.
- Internet connection.

### 1. Clone the repository

```bash
git clone https://github.com/aiBYmars/X-Auto-Post-System.git
cd X-Auto-Post-System
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your local environment file:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and add your Gemini API key:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=
BOT_MODE=dry-run
POST_INTERVAL_MINUTES=30
```

Obtain a Gemini API key from:

https://aistudio.google.com/apikey

Never upload your actual `.env` file or API credentials to GitHub.

### 4. Run automated tests

```bash
npm test
```

### 5. Run the news-processing demonstration

Ensure the environment is configured with:

```env
BOT_MODE=dry-run
```

Then execute:

```bash
npm start
```

The application will collect news, process articles, use Gemini to select a story, generate a post and validate its contents.

**Dry-run mode does not publish anything to X.**

## Configuration

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API credential |
| `GEMINI_MODEL` | Optional Gemini model selection |
| `BOT_MODE` | Application execution mode; use `dry-run` for demonstrations |
| `POST_INTERVAL_MINUTES` | Time between processing cycles |

## Project Structure

```text
X-Auto-Post-System/
|
|-- src/
|   |-- index.js       # Main application and processing workflow
|   |-- news.js        # RSS collection and article filtering
|   |-- gemini.js      # Gemini integration and content generation
|   |-- twitter.js     # Legacy Playwright publishing prototype
|   |-- utils.js       # Validation, logging and file operations
|
|-- tests/
|   |-- test.js        # Application tests
|
|-- data/              # Local article-processing history (excluded)
|-- browser-data/      # Local browser data (excluded)
|
|-- .env.example       # Environment configuration template
|-- .gitignore
|-- package.json
|-- package-lock.json
|-- Dockerfile
|-- docker-compose.yml
|-- README.md
```

## Security

- API credentials are stored in a local `.env` file.
- `.env` is excluded through `.gitignore`.
- Browser authentication data is excluded.
- Runtime data and local dependencies are not included in the repository.
- Never commit private credentials, cookies, authentication tokens or browser profiles.

## Important Publishing Notice

This repository originated as an experimental news-to-X automation project and includes a legacy Playwright browser-publishing module.

The recommended portfolio demonstration uses dry-run mode for news processing and draft generation.

Do not use browser scripting to automate interactions with X. Any future automated publishing integration should use an officially supported method and comply with the current X Automation Rules:

https://help.x.com/en/rules-and-policies/x-automation

## Future Improvements

Potential development directions include:

- Integration with the official X API for compliant publishing.
- Improved news relevance scoring.
- Stronger article similarity detection.
- Feed health monitoring.
- Better error handling and retry mechanisms.
- News category prioritization.
- Content performance analytics.
- Editorial performance feedback.

## Developer

**AI by MARS**

GitHub: https://github.com/aiBYmars
## Project Screenshots

### 1. News Aggregation
![RSS News Aggregation](assets/screenshots/01-news-aggregation.png)

### 2. Gemini AI Processing
![AI Story Selection and Content Generation](assets/screenshots/02-gemini-ai-processing.png)

### 3. Automated Testing
![Automated Test Results](assets/screenshots/03-automated-tests.png)

