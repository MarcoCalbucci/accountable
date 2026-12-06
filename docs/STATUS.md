# Status

The MVP is built (`docs/plan.md`), and `npm test` passes. It runs in Docker: the build, the smoke test, the data surviving `docker compose down` and `up`, and the reset and empty commands have all been checked. The product owner has tried the app in a browser. The branch was reviewed against `docs/REVIEW.md`, and the findings are fixed except the first one below.

Still to do:

- **Keep the app to this computer.** Docker publishes the port on every network interface, and the app has no sign-in, so others on the same network can open it and change the data. Accepted for now, for testing on a home network. Before real data or a shared network, change the port in `compose.yaml` to `"127.0.0.1:${ACCOUNTABLE_PORT:-80}:80"`.
- **Node.js 24 or later.** The tests ran on Node 22.19, which works with warnings. The stack asks for 24 or later.

## Run it with Docker

Docker is all you need. Run these from the repo root.

| Command | What it does |
|---|---|
| `docker compose up -d --build` | Builds and starts the app at `http://localhost` |
| `docker compose down` | Stops it. The data stays |
| `docker compose run --rm backend python -m accountable.seed` | Resets the data to fresh sample data. Deletes what you added |
| `docker compose run --rm backend python -m accountable.seed --empty` | Empties the data, to start with your own |

Refresh the browser after a reset.

**If port 80 is taken,** `docker compose up` stops with an error such as "port is already allocated" or "ports are not available". Copy `.env.example` to `.env`, set `ACCOUNTABLE_PORT=8080`, run the command again and open `http://localhost:8080`. The time zone that decides what "today" is, `TZ`, is in the same file.

## Develop it

You need Node.js 24 or later, uv and Google Chrome (for the end-to-end tests).

| Command | What it does |
|---|---|
| `npm install` | Installs the frontend's libraries. uv installs the backend's by itself |
| `npm run dev` | Starts the app at `http://localhost:5173`, with hot reload. The API is on port 8000 |
| `npm run seed` | Resets the development data to fresh sample data |
| `npm run seed -- --empty` | Empties the development data |
| `npm test` | Runs every test: pytest, Vitest and Playwright. About four minutes |
| `npm run test:docker` | Checks the app running in Docker, after `docker compose up -d --build`. If you changed the port in `.env`, set `ACCOUNTABLE_PORT` in the shell too |

Docker and development have separate databases: data added in one doesn't show in the other. Development's is `data/accountable.db`. The tests use their own.

## Choices made in the build

Where the spec was silent, or the build differs from it:

- A stage changed from a form or the deal's page puts the card at the top of its new column.
- A won or lost deal whose close date is cleared gets today's date.
- A won or lost deal can't have a close date after today. It would drop out of the board and the dashboard.
- The dashboard's late deals link to Deals showing only those (`/deals?show=late`), and "See all in Deals" to the won or lost ones. A button there shows all the deals again.
- A card dropped above or beside the board goes back to its place.
- The funnel counts a deal in every stage from the earliest to the furthest it has visited, Won included if it was reopened.
- The sample data has two probabilities set by hand, so expected revenue is $272,500, not the mockup's $276,300. The funnel's figures differ too, since they come from the deals' stage history.
- `lost-grey` is slightly lighter than first agreed, so its text is readable (`docs/spec.md`).
- The Docker smoke test has its own Playwright config, `e2e/docker.config.ts`, and runs with `npm run test:docker`.

## MVP: planning

- `docs/intent.md` agreed in the Plan stage interview: delete rules (no cascade from organizations), stage probabilities, close dates, Won makes the contact a customer, activity links, dashboard ranges, sample data, empty start, offline fonts, a success criterion for the problem itself.
- `docs/TECH_STACK.md` updated: the app runs with Docker Compose (backend, frontend, Caddy on port 80).

- `docs/spec.md` agreed: requirements, design and technical design, with the nine concerns at the top decided. Next: the mockups.
- The brand guidelines moved from `docs/BRAND.md` into the `brand` skill, `.claude/skills/brand/SKILL.md`.
- Three mockups of the dashboard and pipeline in `docs/mockups/`, each with a screenshot of both screens. Chosen: mockup 2's dashboard and mockup 1's pipeline, both with mockup 2's rail (`docs/spec.md` section 5).
- `docs/plan.md` written: the files, the work in nine phases, the risks and the tests.
