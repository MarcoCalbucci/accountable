# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that `docs/plan.md` can be built from. If the two disagree, intent.md wins, except where a concern below has been decided otherwise. The look follows the brand skill (`.claude/skills/brand/SKILL.md`); the mockups will settle the details, and the chosen one will be recorded at the end.

## Concerns

These were raised when the spec was drafted. The product owner agreed every recommendation on 2026-12-06, and the rest of the spec follows them.

1. **What "today" is inside Docker.**
   - **Problem:** late deals, overdue follow-ups, "this month" and the sample data's dates all depend on today's date. A container runs on UTC unless told otherwise, so in the evening in Italy the app would already be on tomorrow.
   - **Decision:** `compose.yaml` passes `TZ` to the backend, read from a `.env` next to it, with `Europe/Rome` as the default. `npm run dev` uses the computer's own time zone.

2. **The Won and Lost columns would grow forever.**
   - **Problem:** every deal ever won or lost would sit on the board.
   - **Decision:** the Won and Lost columns show deals closed in the last six months, the same window as the dashboard's charts, and say so ("Last 6 months"). Each ends with a "See all in Deals" link. Their totals cover the same window.

3. **Which deals the funnel counts.**
   - **Problem:** the intent says a deal counts towards every stage it has been through, but not over what period.
   - **Decision:** the funnel counts every open deal, and every deal won or lost in the last six months. A deal counts towards each stage up to the furthest one it reached. A won deal counts towards every stage up to Won. A lost deal counts up to the stage it was lost from. The funnel's last bar is Won.

4. **A deal created at a later stage has no history before it.**
   - **Problem:** the funnel and the timeline need to know where a deal started.
   - **Decision:** creating a deal records a first history entry, "Created at Proposal", with no previous stage. It shows in the timeline and in recent activity like a move. In the funnel, a deal created at Proposal counts from Proposal onwards. It doesn't count towards New or Qualified.

5. **A deal's history follows its current main contact.**
   - **Problem:** an activity on a deal shows in its main contact's timeline. What happens if the main contact changes?
   - **Decision:** the timeline is worked out when it's shown, so the deal's whole history moves to the new contact's timeline. The full history always stays on the deal.

6. **Reopening a won or lost deal.**
   - **Problem:** the intent doesn't say.
   - **Decision:** the move is recorded like any other, and the deal takes its new stage's probability. Its close date stays as it is and can be edited. Its contact stays a customer.

7. **Port 80 may already be taken.**
   - **Problem:** on Windows, IIS or another web server often holds port 80, and then Caddy can't start.
   - **Decision:** the port is `ACCOUNTABLE_PORT` in `.env`, with 80 as the default. `docs/STATUS.md` says what to do when port 80 is taken.

8. **Activities linked to both a contact and a deal, when one of them is deleted.**
   - **Problem:** the intent says deleting a contact deletes its activities, and deleting a deal deletes its activities. An activity linked to both belongs to each of them.
   - **Decision:** it's deleted only when nothing is left to link it to. Deleting the contact keeps it on the deal, and deleting the deal keeps it on the contact.

9. **Two brand adjustments.**
   - **Fonts:** the brand names Google Fonts, but the app must work offline. So the same three fonts come from Fontsource npm packages, bundled with the app.
   - **Colors:** Cerulean and Raspberry behind small white text are below the 4.5:1 contrast small text needs. Small text and buttons use darker shades of them, as the brand already asks for Sea Green and Marigold (section 2.1). Won, the sixth stage, is Midnight.

---

## 1. Requirements

### 1.1 Who and where

- **User:** one salesperson, using Chrome on their own computer.
- **Screens:** laptop and desktop. Designed at 1440×900, and works down to 1280×800. Light mode only.
- **Runs locally:** in Docker, at `http://localhost`. It needs no internet once built.
- **Saving:** every change saves as it's made. Changes survive a refresh, a restart of the app and a rebuild of its containers.

### 1.2 Records

**Organization**

| Field | Type | Rules |
|---|---|---|
| Name | text | Required |
| Website | text | Optional. Shown as a link, with `https://` added if it's missing |
| Industry | text | Optional. Suggests industries already in use |
| Notes | long text | Optional |

**Contact**

| Field | Type | Rules |
|---|---|---|
| Name | text | Required. One field for the full name |
| Email | text | Optional. Must look like an email address |
| Phone | text | Optional. Any format |
| Job title | text | Optional |
| Organization | link | Optional |
| Status | Lead, Qualified or Customer | Required. New contacts start as Lead |

**Deal**

| Field | Type | Rules |
|---|---|---|
| Name | text | Required |
| Organization | link | Optional |
| Main contact | link | Optional. The picker lists the organization's contacts first, then everyone else |
| Stage | New, Qualified, Proposal, Negotiation, Won, Lost | Required. New deals start at New, or at the stage of the column they're added in |
| Value | whole US dollars, 0 or more | Required |
| Probability | whole percent, 0 to 100 | Comes from the stage. Can be changed on open deals. Fixed at 100% for Won and 0% for Lost |
| Close date | date | Optional. The expected date while the deal is open, the actual date once it's won or lost |
| Position | number | The deal's place in its pipeline column. Not shown |

**Activity**

| Field | Type | Rules |
|---|---|---|
| Type | Note, Call or Email | Required. Starts as Note |
| Description | long text | Required |
| Contact | link | At least one of contact and deal. Filled in from the page it's logged on |
| Deal | link | As above |
| When | date and time | Required. Starts as now |
| Follow-up date | date | Optional |
| Done | yes or no | Only applies when there's a follow-up date |

**Stage change.** The app records one each time a deal is created or changes stage: the deal, the previous stage (empty on creation), the new stage and when. It can't be edited or deleted. It goes when its deal is deleted.

Every record keeps the time it was created and last updated.

### 1.3 Rules

**Stages and probability**

- **Usual probabilities:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. These are fixed.
- **Changing stage:** a deal can change stage on the board, on its own page or in its edit form. Whichever way it happens, the app does the same things:
  1. It sets the probability to the new stage's usual one.
  2. It records a stage change, shown as "Moved from Proposal to Negotiation".
  3. If the new stage is Won or Lost, it sets the close date to today.
  4. If the new stage is Won and the deal's main contact isn't a customer yet, it makes them one.
- **In the edit form,** changing the stage fills in the new stage's probability. The user can change it before saving, and what they save is kept.
- **A probability set by hand** is kept through other edits and through moves within a column. The next stage change replaces it. When a deal's probability differs from its stage's usual one, the deal shows "Set by hand".
- **Moving a card within its column** changes only its position.
- **Creating a deal at Won or Lost:** the close date is today if none is entered. At Won, the main contact becomes a customer. The first history entry says "Created at Won" (concern 4).

**Late deals.** A deal is late when it's open (New to Negotiation) and its close date is before today. It shows "Late" and how many days, in the Deals table, on its card and on its page. A deal with no close date is never late.

**Timelines** (newest first)

- **A deal's timeline:** its activities and its stage changes.
- **A contact's timeline:**
  - their own activities
  - the activities and stage changes of every deal they're the main contact on (concern 5)
  - each deal entry is labeled with the deal's name
  - an activity linked to both the contact and one of their deals shows once
- **An organization's timeline,** read-only: the activities and stage changes of its contacts and deals, each labeled with the record it belongs to.

**Follow-ups**

- **Open follow-up:** an activity with a follow-up date that isn't done.
- **Overdue:** its date is before today.
- **Due soon:** its date is today or in the next 14 days. A follow-up due today shows "Today".
- **Marking done:** on the dashboard or on a timeline. It can be marked not done again on the timeline.

**Deleting**

| Deleting | Kept, but unlinked | Deleted with it |
|---|---|---|
| Organization | Its contacts and deals, left with no organization | Nothing else |
| Contact | The deals they're the main contact on, left with no main contact. Activities also linked to a deal stay on the deal | Their activities that aren't linked to a deal |
| Deal | Its organization and main contact. Activities also linked to a contact stay on the contact | Its stage changes, and its activities that aren't linked to a contact |
| Activity | Nothing | Nothing else |

The confirmation gives the real counts (section 2.4). A delete can't be undone.

### 1.4 Dashboard figures

**"Today"** is the date in the app's time zone (concern 1). Months are calendar months. "The last six months" means this month and the five before it.

| Figure | How it's worked out |
|---|---|
| Revenue won this month | Total value of Won deals whose close date is this month. Under it, the change from last month in dollars |
| Open pipeline | Total value of open deals, and how many there are |
| Expected revenue | Sum of value × probability over open deals, rounded to whole dollars at the end |
| Late deals | How many open deals are late, and their total value |
| Revenue won (line chart) | Revenue won in each of the last six months |
| Deals won (bar chart) | Deals won and deals lost in each of the last six months, side by side |
| Funnel | For each stage from New to Won: how many deals reached it and their total value (concern 3). Each bar shows what share of the New bar it keeps |
| Recent activity | The 10 latest activities and stage changes up to now, across all records, newest first |
| Follow-ups | Every overdue follow-up, oldest first, then those due in the next 14 days, soonest first |

### 1.5 Tables

Organizations, Contacts and Deals all work the same way:

- **Search:** filters as you type, ignores case, and matches the text of any column shown. Typing "proposal" finds deals at Proposal.
- **Sort:** click a heading to sort by it, and again to reverse. An arrow shows the direction.
- **Count:** "40 contacts", or "12 of 40 contacts" while filtered.
- **Add:** a "New organization", "New contact" or "New deal" button.
- **Edit and delete:** icon buttons on every row. Clicking anywhere else on the row opens the record.
- **Pages:** 25 rows a page, with the headings in view while scrolling. Search and sort cover every row, not only the page shown.

| Table | Columns | Starts sorted by |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, A to Z |
| Contacts | Name, Status, Organization, Job title, Email, Phone | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date, soonest first, undated last |

Contacts also have a status filter: All, Lead, Qualified or Customer, each with its count. It works together with the search.

### 1.6 Sample data

- **Size:** about 15 organizations in at least six industries, 40 contacts, 30 deals and 80 activities.
- **Dates:** every date counts back or forward from the day the data is loaded, so "late" and "last month" stay true after each reset.
- **Every case appears:**
  - every contact status and every deal stage
  - deals won and lost in each of the last six months, at least one win a month, rising over time
  - open deals expected to close in the coming months, and three or four running late
  - a couple of probabilities set by hand
  - a contact and a deal with no organization
- **Consistent with the rules:** the main contact of every won deal is a customer.
- **History:** each deal has stage changes leading up to its current stage, so the funnel, timelines and recent activity have something to show.
- **Follow-ups:** some overdue, one due today, some due in the next 14 days, some later, and some already done.
- **Names:** every company and person is made up.
- **Repeatable:** a fixed random seed, so the same day always gives the same data, and tests can rely on it.
- **New database:** a new, empty database fills itself with the sample data the first time the app starts.
- **Reset:** a command wipes the data and loads the sample data again.
- **Empty:** a command wipes the data and leaves it empty. The app doesn't refill it on the next start. Every screen has a friendly empty state.

### 1.7 Formats and quality

- **Dates:** `Dec 6, 2026`. Date and time: `Dec 6, 2026, 2:30 PM`.
- **Money:** `$12,500`, in whole dollars. Chart axes may shorten it to `$150k`; everywhere else it's written out in full.
- **Percentages:** `25%`.
- **Errors:** none in Chrome's console on any screen.
- **Speed:** every screen loads with the sample data in under a second.
- **Keyboard:** forms and dialogs work from the keyboard. Escape closes a dialog. Cards can be moved with the keyboard as well as the mouse.
- **No server:** if the backend can't be reached, the page says so in plain words (section 2.4).

---

## 2. Design

### 2.1 Brand applied

**Fonts**

| Font | Used for |
|---|---|
| Instrument Sans | All interface text |
| JetBrains Mono | Money, dates, percentages and counts, in tables, cards and figures |
| Instrument Serif | Sparingly: empty states |

**Colors**

| Token | Value | Use |
|---|---|---|
| `page` | `#F0F4F5` | Page background |
| `panel` | `#FFFFFF` | Panels, cards, dialogs and tables |
| `ink` | Midnight `#073B4C` | Text and headings |
| `ink-muted` | `#4F6D77` | Labels and secondary text |
| `sea-green` | `#06D6A0`, Midnight text | Main buttons, active navigation, the revenue chart |
| `sea-green-text` | `#05775A` | Sea Green as text and links |
| `marigold` | `#FFC145`, Midnight text | Qualified |
| `marigold-text` | `#8A5D00` | Marigold as text, "Set by hand" |
| `coral` | `#F78C6B`, Midnight text | Proposal |
| `coral-text` | `#B4472A` | Coral as text |
| `cerulean` | `#118AB2` | Negotiation. White text only at 16px bold or larger |
| `cerulean-dark` | `#0B6E8F` | Cerulean as text, and behind small white text |
| `raspberry` | `#EF476F` | Alerts only: Late, Overdue |
| `raspberry-dark` | `#C42850` | Alert text, and Delete buttons behind white text |
| `lost-grey` | `#90A3AA`, Midnight text | Lost, taken from Midnight. Lightened at the build from `#8A9EA5`, where Midnight text only reached 4.3:1 |
| `sea-mist` | `#CDD8DB`, Midnight text | Lead status, quiet fills |

Every text color is checked at the build for 4.5:1 on its background.

**Stage colors.** The four open stages follow the brand's order for things side by side. Raspberry is kept for alerts, so it's never a stage color.

| Stage | Fill | Text on it |
|---|---|---|
| New | Sea Green | Midnight |
| Qualified | Marigold | Midnight |
| Proposal | Coral | Midnight |
| Negotiation | Cerulean | White, bold |
| Won | Midnight | White |
| Lost | Lost grey | Midnight |

**Contact status colors.** Lead is Sea Mist, Qualified is Marigold, Customer is Sea Green.

**Charts**

- **Revenue won (line):** a `sea-green-text` line, 2.5px, with dots on each month, over a flat Sea Green tint. No gradient.
- **Deals won and lost (bars):** won in Midnight, lost in Lost grey.
- **Funnel:** stepped vertical bars in the stage colors, New to Won.
- **Pipeline split:** a thin bar split by stage, with each open stage's share of the value under it.
- **Gridlines:** pale and horizontal only. Axis labels in `ink-muted`.
- **Tooltips:** every chart shows the exact figure on hover.

**Shapes and spacing**

- **Panels:** 12px corners, no outline, no shadow. White on the grey page is enough.
- **Cards:** 8px corners. A card lifts with a soft shadow only while it's being dragged.
- **Buttons and inputs:** 8px corners. Inputs are filled `page` grey with no border, and show a 2px Sea Green ring when focused.
- **Spacing:** a 4, 8, 12, 16, 24 and 32px scale.
- **Type sizes:** page titles 22px semibold; panel titles 16px semibold; body 14px (13px on the Pipeline board); small text 12px; headline figures 30px in JetBrains Mono.

**Never**

- Borders on one edge, such as a colored stripe on a card or panel, or a line along the top of the page.
- Gradient fills.
- Exclamation marks.

**Tone.** Short, plain labels: "New deal", "Log activity", "Mark won", "Mark lost", "Save", "Cancel", "Delete". Money always shows its `$`.

### 2.2 App shell

- **Sidebar:** a narrow Midnight icon rail, 84px wide, on the left and always visible, as in mockup 2. It doesn't collapse or expand.
  - At the top, a 40px Sea Green square with a Midnight "A".
  - The pages, in order of daily use: Dashboard, Pipeline, Deals, Contacts, Orgs. Each is a lucide icon with its short name under it in Sea Mist, 11px. "Orgs" shows "Organizations" on hover and to screen readers.
  - The current page is a Sea Green rounded square with a Midnight icon and label.
- **Content:** 24px padding at the sides. Each page opens with a header row: the title on the left and its actions on the right. No top bar.
- **Addresses:** every page has its own address, such as `/deals/12`, so the back button and a refresh land where you were.

### 2.3 Screens

**Dashboard.** As in mockup 2 (`docs/mockups/2-compact-rail-dashboard.png`).

```
+----+---------------------------------------------------------------------+
| A  | Dashboard [Sun, Dec 6, 2026]                           [+ New deal] |
|    | +-----------------------------------------------------------------+ |
|Dash| | Won this month   | Revenue won, last 6 months (line)            | |
|    | | $48,000          |                                              | |
|Pipe| | $26,500 less     |                                              | |
|    | | Won in 6 months  |                                              | |
|Deal| | $321,000 . 10/4  |                                              | |
|    | +-----------------------------------------------------------------+ |
|Cont| +--------------------+ +----------------+ +----------------------+ |
|    | | Open pipeline      | | Deals won and  | |[Follow-ups|Recent]   | |
|Orgs| | $612k $276k Late 4 | | lost (bars)    | | OVERDUE              | |
|    | | [==|===|====|===]  | |                | | [ ] Send the quote   | |
|    | | Sales funnel       | |                | | NEXT 14 DAYS         | |
|    | | (stepped bars)     | |                | | LATEST (2 entries)   | |
|    | +--------------------+ +----------------+ +----------------------+ |
+----+---------------------------------------------------------------------+
```

- **Header row:** the title "Dashboard", today's date as a chip, and the New deal button on the right.
- **Revenue panel,** across the full width:
  - on the left: "Won this month" in large figures, with the change from last month under it (`raspberry-dark` when it's lower, `sea-green-text` when it's higher). Then "Won in the last 6 months", with how many deals were won and lost.
  - on the right: the Revenue won line chart, one point a month.
- **Three panels below:**
  - **Open pipeline:** value, expected revenue, and late deals with their value in `raspberry-dark`. Under them, a bar split by stage with each open stage's share of the value. Then the sales funnel, as stepped vertical bars from New to Won in the stage colors, each with its value above and its name and deal count below. Late deals links to Deals sorted by close date.
  - **Deals won and lost:** the bar chart, won in Midnight and lost in Lost grey, side by side for each month.
  - **Follow-ups and recent activity,** as two tabs:
    - **Follow-ups** (the default, with the open count in the tab): "Overdue" in `raspberry-dark`, each row with a Raspberry-tinted chip such as "9d late". Then "Next 14 days", each row with its date or "Today". Each row has a checkbox, the description and the contact or deal as a link. Ticking it marks it done and it leaves the list. Under them, "Latest": the two most recent entries of recent activity.
    - **Recent activity:** the 10 latest entries, each with an icon for the type, the description or "Moved from X to Y", the record as a link, and the date.
- **Live:** marking a deal won, or logging a follow-up anywhere, shows on the dashboard the next time it opens, with no reload.

**Pipeline.** As in mockup 1, with the rail from mockup 2 (`docs/mockups/4-chosen-pipeline-pipeline.png`).

```
+----+---------------------------------------------------------------------+
| A  | Pipeline  [16 open deals]                   [Search] [+ New deal]   |
|    | +-----------------------------------------------------------------+ |
|Dash| | Open pipeline $612,000   Expected revenue $276,300   Late 4     | |
|    | +-----------------------------------------------------------------+ |
|Pipe| +--------+ +--------+ +--------+ +--------+ +-------+ +-------+    |
|    | |New 5  +| |Qual 4 +| |Prop 4 +| |Neg 3  +| |Won 10+| |Lost 4+|    |
|Deal| |$98,000 | |$154,000| |  ...   | |  ...   | |Last 6 | |Last 6 |    |
|    | |Exp ... | |Exp ... | |        | |        | |months | |months |    |
|Cont| |+------+| |        | |        | |        | |+-----+| |       |    |
|    | ||Card  || |        | |        | |        | ||Card || |       |    |
|Orgs| |+------+| |        | |        | |        | |+-----+| |       |    |
+----+---------------------------------------------------------------------+
```

- **Header row:** the title, a chip with the number of open deals, a search box and the New deal button.
- **Search:** filters the cards by deal name, organization or contact. The totals still count every deal, and a line says so: "Showing 5 of 16 deals. Totals include all of them."
- **Summary panel:** open pipeline, expected revenue and the number of late deals, for the open deals only.
- **Columns:**
  - six columns sharing the width, at least 160px each. If the window is too narrow, the board scrolls sideways.
  - each column has a pale tint of its stage color as its background. A fill, never a border.
  - each column scrolls on its own, so the board fits the window.
- **Column headers:** the stage as a filled pill, the deal count and a "+" button. Open stages show their total value and expected revenue. Won shows the value won and Lost the value lost, both "Last 6 months" (concern 2).
- **Adding:** "+" opens the New deal form at that stage. The new card goes to the top of the column.
- **Cards:** white, compact, with no colored edges.
  - **Open deals:** the name and the organization, each on one line, cut short with "…". Then the value, the probability and the close date on one row. A probability set by hand shows a pencil icon in `marigold-text`, with "Set by hand" on hover. A late deal shows "Late · 5 days" in `raspberry-dark` with an alert icon.
  - **Won and Lost:** the name, the value and the close date.
  - Clicking a card opens the deal.
- **Dragging:** a gap shows where the card will land, anywhere in any column. The card stays where it's dropped, and the totals change the moment it drops.

**Tables** (Organizations, Contacts, Deals)

- **Header row:** the title and count, the search box and the New button. Contacts also have their status filter as a segmented control.
- **Rows:** a faint alternate tint and a hover tint, no lines between them.
- **Row actions:** pencil and bin icon buttons at the end of each row, labeled for screen readers, such as "Edit Acme Freight".
- **Badges:** stages and statuses as colored pills. Late deals show a Raspberry "Late" chip next to the close date.
- **Figures:** money and dates right-aligned in JetBrains Mono.

**Organization page**

- **Header:** the name, industry, website link and notes, with Edit and Delete.
- **Totals:** open pipeline and value won to date.
- **Contacts:** name, status, job title and email.
- **Deals:** name, stage, value and close date.
- **Timeline:** read-only, each entry labeled with its contact or deal.

**Contact page**

- **Header:** the name, status pill, job title, organization link, email (a mail link) and phone, with Edit and Delete.
- **Side column:** the deals they're the main contact on.
- **Main column:** the timeline, with a "Log activity" box on top. Each entry has:
  - a type icon, the description and the date and time
  - "on deal: X" for deal entries
  - its follow-up date and a checkbox, if it has one
  - an edit and delete menu on activities. Stage changes have no menu.

**Deal page**

- **Header:** the name, stage pill and "Late" if it applies, with Edit and Delete.
- **Stage bar:** six steps, with the current one filled. Clicking a step moves the deal there. "Mark won" and "Mark lost" sit beside it.
- **Facts:** value, probability ("Set by hand" when it applies), expected revenue, close date, organization link and main contact link.
- **Timeline:** with a "Log activity" box, the same as on the contact page.

**Forms.** Every add and edit form opens in a dialog over the current page.

- **Labels and errors:** labels sit above the fields. Required fields are marked, and errors show under the field.
- **Saving:** Save is disabled until the required fields are filled. Saving closes the dialog, and the page updates.

**Log activity box**

- The type, as three buttons: Note, Call or Email.
- The description.
- When, which starts as now.
- An optional follow-up date.
- On a contact page, an optional deal of theirs. On a deal page, the contact is left empty: the activity already shows on the main contact's timeline.
- A Save button.

### 2.4 Interactions and messages

- **Drag and drop:** the card moves at once and the totals update. The save happens in the background. If it fails, the card goes back and a message explains why.
- **Won and Lost:** moving a deal to Won shows a message saying what happened: "Acme renewal won. Close date set to Dec 6, 2026. Jane Park is now a customer." The last sentence appears only if their status changed. Lost works the same way, without the customer part.
- **Messages:** small notices at the bottom right that close by themselves after 4 seconds. They're used for stage changes, deletes and errors. Saving a form gives no message, because the change is visible.
- **Delete confirmations,** with the real counts:
  - "Delete Northwind Logistics? Its 4 contacts and 3 deals will be kept, with no organization."
  - "Delete Jane Park? Their 2 deals will be kept, with no main contact. Their 6 activities will be deleted."
  - "Delete Acme renewal? Its 5 activities and its stage history will be deleted."
  - Each ends "This can't be undone." The buttons are Cancel and "Delete organization", "Delete contact" or "Delete deal", in `raspberry-dark`.
- **Empty states:** "No follow-ups due in the next 14 days.", "No deals won yet.", "No activity yet. Log the first one above.", "No contacts match 'xyz'."
- **Loading:** pale placeholder blocks in the shape of the panels.
- **No server:** a banner: "Can't reach Accountable. Check that it's still running, then refresh."

---

## 3. Technical design

### 3.1 How it fits together

```
Chrome --> Caddy :80 --+-- /api/* --> backend :8000 (FastAPI, SQLAlchemy Core) --> SQLite in volume
                       +-- the rest --> frontend :80 (the built React app)
```

- **Where the rules live:** every rule in 1.3 and 1.4 is in the backend's service layer, one service per area: organizations, contacts, deals, activities and the dashboard. Routes call their own area's service and never change data themselves. A deal's stage only changes through one function in the deals service, so the board, the deal page and the edit form behave the same way.
- **What the frontend works out:** only formatting, and the board's instant totals, using the same formula as the backend. The server's figures replace them once the save finishes.
- **Ready-made figures:** the API returns each deal's expected revenue, days late and "set by hand" flag, so there's one source of truth.

### 3.2 Docker

`compose.yaml` at the repo root:

| Service | Image | What it does |
|---|---|---|
| `backend` | Built from `backend/Dockerfile`: Python 3.12 slim, with uv installing from `uv.lock` | Runs Uvicorn on port 8000, inside the Compose network only. Keeps the database in the `accountable-data` volume, at `/data/accountable.db` |
| `frontend` | Built from `frontend/Dockerfile`: Node builds the app, then a Caddy image serves the files | Serves the built app on port 80, inside the Compose network only. Unknown paths get `index.html`, so every page address works on a refresh |
| `caddy` | The official `caddy:2` image, with `Caddyfile` from the repo root | The only published port: `${ACCOUNTABLE_PORT:-80}:80`. Sends `/api/*` to `backend:8000` and everything else to `frontend:80` |

- **The Caddyfile's site address is `:80`**, so Caddy serves plain HTTP and never asks for a certificate.
- **Start order:** `caddy` waits for `backend` to pass its health check, `GET /api/health`.
- **Restarts:** every service has `restart: unless-stopped`, so the app comes back when Docker starts.
- **Settings:** an optional `.env` beside `compose.yaml`, with `TZ` (default `Europe/Rome`) and `ACCOUNTABLE_PORT` (default 80). `.env.example` shows both. Git ignores `.env`.
- **Images:** pinned to a major version, and each Dockerfile copies the lockfile before the code, so a rebuild after a code change is quick.

### 3.3 Libraries

| Need | Library |
|---|---|
| Pages and links | React Router |
| Server data, caching and instant updates | TanStack Query |
| Tables (search, sort, pages) | TanStack Table |
| Charts | Recharts |
| Drag and drop, including the keyboard | dnd-kit |
| Forms and validation | React Hook Form with Zod |
| Dialogs, menus, select boxes and popovers | Radix UI primitives |
| Icons | lucide-react |
| Messages | Sonner |
| Dates | date-fns |
| Fonts, served offline | Fontsource |
| Styling | CSS Modules, with the color tokens as CSS variables in one file |
| Backend | FastAPI, Pydantic, pydantic-settings, SQLAlchemy Core, Uvicorn |
| Running both servers in development | concurrently |
| Tests | Vitest with Testing Library, pytest with FastAPI's TestClient, Playwright Test |

### 3.4 Data model

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at, updated_at |
| `contacts` | id, name, email, phone, job_title, organization_id (emptied when the organization is deleted), status, created_at, updated_at |
| `deals` | id, name, organization_id (emptied), main_contact_id (emptied), stage, value, probability, close_date, position, created_at, updated_at |
| `activities` | id, type, description, occurred_at, follow_up_date, follow_up_done, contact_id, deal_id (at least one set), created_at, updated_at |
| `stage_changes` | id, deal_id, from_stage (empty on creation), to_stage, changed_at |
| `app_state` | key, value. Records that the data was emptied on purpose, so the app doesn't refill it |

- **Deletes:** SQLite's foreign keys are on, and the service does each delete step by step in one transaction, so the counts in the confirmation are exactly what happens.
- **Indexes:** on every link column, and on `follow_up_date` and `close_date`.
- **Schema:** the tables are created at startup if they're missing. No migration tool in the MVP.
- **Time:** times are stored in UTC, dates as plain dates. "Today" is the date in `TZ`. Tests can fix "today" with an environment variable.
- **Database file:** set by `ACCOUNTABLE_DB`. In Docker, `/data/accountable.db` in the volume. In development, `data/accountable.db`, which git ignores. The tests use their own file.

### 3.5 API

All under `/api`, in JSON.

| Call | What it does |
|---|---|
| `GET /health` | Answers when the database is ready |
| `GET /organizations` | The list, with counts of contacts and open deals, and open value |
| `GET /organizations/{id}` | One organization, with its contacts and deals |
| `POST /organizations`, `PATCH /organizations/{id}` | Create, update |
| `GET /organizations/{id}/delete-preview` | What a delete would keep and remove, as counts |
| `DELETE /organizations/{id}` | Delete, following the rules |
| The same five calls for `/contacts` and `/deals` | `GET /contacts` takes `?status=` |
| `POST /deals/{id}/move` | Takes `{stage, index}`. Changes the stage, the position or both |
| `GET /organizations/{id}/timeline`, `/contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes merged, newest first |
| `POST /activities`, `PATCH /activities/{id}`, `DELETE /activities/{id}` | Log, edit, delete, mark a follow-up done or not done |
| `GET /dashboard` | Everything the dashboard shows, in one call |
| `GET /meta` | The stages with their usual probabilities, and today's date |

Bad input returns a 422 with a message for each field. An unknown id returns a 404.

### 3.6 Commands

**Running it,** with only Docker installed:

| Command | What it does |
|---|---|
| `docker compose up -d --build` | Builds and starts the app at `http://localhost` |
| `docker compose down` | Stops it. The data stays in the volume |
| `docker compose run --rm backend python -m accountable.seed` | Resets the data to fresh sample data |
| `docker compose run --rm backend python -m accountable.seed --empty` | Empties the data |

**Developing it,** with Node and uv installed:

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning |
| `npm run dev` | Starts FastAPI and Vite together, with hot reload. Vite passes `/api` on to FastAPI |
| `npm run seed` | Resets the development database to the sample data. `npm run seed -- --empty` empties it |
| `npm test` | Runs pytest, then Vitest, then Playwright, and fails if any of them fails. The end-to-end tests start their own servers on other ports, with their own database |

`docs/STATUS.md` gives these commands, and what to do when port 80 is taken.

### 3.7 How each success criterion is tested

| # | Unit tests | End-to-end test |
|---|---|---|
| 1 | Seed: counts, every status and stage, wins in each of the last six months | The app opens on the dashboard, with data on every screen. A smoke check that `docker compose up` serves the app on port 80 |
| 2 | Create, update, delete, unlink, seed and empty | Add, search, sort, edit and delete on each table, then refresh. Reset with the seed |
| 3 | Status filter on the contacts list | Filter contacts by status. Linked records on each record's page |
| 4 | Move: stage, position, probability reset. A probability set by hand survives an edit | Drag to another column and within a column, refresh, and check the totals and the Deals table |
| 5 | Timeline merging, including deal entries on the contact and the organization | Log an activity and a follow-up, then see them on the deal, the contact and the dashboard |
| 6 | Month edges, the funnel's counting, Won side effects | Mark a deal won, then check the dashboard figures and the contact's status |
| 7 | Formatting helpers, color contrast | A screenshot of every screen |
| 8 | Dashboard figures against the sample data | From the dashboard alone, find a company's contacts, its open deals, its last activity and its next follow-up |
| 9 | None | A console-error check on every page. Then Claude's pass in Chrome with a screenshot of every screen, then the product owner's |

---

## 4. Not in the MVP

Beyond the list in `intent.md`, these were considered and left out:

- A period picker on the dashboard. It always shows the last six months.
- Comparisons with earlier periods, beyond the change from last month in the Won tile.
- Saved filters, and a stage filter on Deals. Search already matches stage names.
- Undo after a delete, bulk edit and bulk delete.
- A search across the whole app.
- Editing the stages' usual probabilities.
- A database migration tool. That comes with Supabase.
- HTTPS. Caddy serves plain HTTP on the local machine.

## 5. Chosen mockup

Three mockups were made on 2026-12-06, each showing the dashboard and the pipeline with the same sample data. The product owner chose on 2026-12-06:

| Part | Taken from | What it brings |
|---|---|---|
| Dashboard | Mockup 2, Compact rail | Revenue won across the full width, then the open pipeline with its split and stepped funnel, the deals won and lost, and follow-ups beside recent activity as tabs |
| Pipeline | Mockup 1, Midnight sidebar | Columns tinted with their stage color, airy white cards, and a simple summary panel |
| Sidebar | Mockup 2, Compact rail | The narrow icon rail, so the app has one shell and the six pipeline columns get more width |

The two choices came with different sidebars. The rail was taken for both screens, because it belongs to the chosen dashboard and leaves the board more room.

The references for the build, and for comparing the app with the design at Test:

- Dashboard: `docs/mockups/2-compact-rail.html` and `2-compact-rail-dashboard.png`
- Pipeline: `docs/mockups/4-chosen-pipeline.html` and `4-chosen-pipeline-pipeline.png`: mockup 1's pipeline with mockup 2's rail

Not taken: mockup 1's dashboard, with its greeting and four figure tiles. Mockup 2's denser pipeline, with white columns and one-line cards. Mockup 3 (Midnight hero), with its dark band of figures, its funnel drawn as a funnel and its probability bars on the cards. Mockups 1 to 3 stay as the record of the options.
