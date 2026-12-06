# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far, and how to run, reset and empty the app

## Commands

- `npm run dev`: the app at `http://localhost:5173`, with hot reload
- `npm test`: every test. One part: `npm run test:backend`, `test:frontend` or `test:e2e`
- `npm run seed`: resets the development data to the sample data (`-- --empty` empties it)
- `docker compose up -d --build`: the app at `http://localhost`, then `npm run test:docker` to check it

## Where the rules live

The rules live in the backend's services, `backend/accountable/services/`. Routes only call them, and the frontend shows what they return. "Today" comes from `clock.py`, never from the browser.

Update `docs/STATUS.md` when you finish a piece of work
