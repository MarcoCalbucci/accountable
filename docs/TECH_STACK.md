This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root
3. Docker Compose to run the app, with Caddy as the reverse proxy

The frontend gets its data from the backend's JSON API, under `/api`. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The brand's fonts are bundled with the frontend (the `@fontsource` packages), so the app makes no requests to the internet.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

## Running it: Docker

A `compose.yaml` at the repo root has three services:

- `backend`: the FastAPI app
- `frontend`: the Vite production build, served as static files
- `caddy`: the reverse proxy, and the only service that publishes a port. It listens on port 80, sends `/api/*` to the backend and everything else to the frontend. Plain HTTP: the Caddyfile's site address is `:80`, so Caddy doesn't try to get a certificate.

The SQLite database file lives in a named volume, so the data survives restarts and rebuilds.

- `docker compose up --build` starts the app at `http://localhost`
- one `docker compose run --rm backend ...` command resets the database to the sample data, and another empties it

Docker is the only prerequisite for running the app.

## Developing it: npm scripts

For development and testing, on a machine with Node.js and uv installed. The commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, with hot reload, outside Docker
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the development database to the sample data

The development database is a file of its own, separate from the one in the Docker volume.

`docs/STATUS.md` says how to run the app, with the exact commands. `README.md` is the course's own guide, so leave it as it is.

## Testing

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
