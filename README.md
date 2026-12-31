# LabMate

LabMate is a Vietnamese-language web app for booking university computer labs. Students and lecturers find a room, submit a request, and track its status. Lab managers review competing requests against a shared calendar for five rooms.

[Quick start](#quick-start) · [Try a booking conflict](#try-a-booking-conflict) · [System diagrams](docs/design/LabMate.pdf) · [AI experiments](ai/README.md) · [Roadmap](docs/agile/BACKLOG.md)

## Quick start

The Windows demo uses **Node.js 24** and npm. The booking workflow runs locally without Python, a GPU, or an AI service. Open a fresh PowerShell window with no staging or production values for `APP_ENV` or `DB_PATH`.

```powershell
git clone https://github.com/tycoon11-bit/LabMate.git
cd LabMate
.\start.bat demo
```

The launcher installs missing dependencies, prepares an isolated SQLite database at `server/data/demo/labmate.db`, and opens [LabMate](http://localhost:5173). Vite proxies requests to the [Express API](http://127.0.0.1:3001/api/health). The first launch needs internet access to install packages. Later launches preserve demo bookings and password changes.

Use the [local demo accounts](docs/hackathon/DEMO.md) to sign in. Students and lecturers must change their initial password on first login. Keep these sample accounts confined to the demo environment.

## Try a booking conflict

A newly seeded database includes two pending requests for **P3, the AI lab**, for the day after seeding. This example takes about a minute.

1. Sign in as the manager and open **Chờ duyệt** (pending requests).
2. Find the lecturer's request for 13:00–15:00 and the student's request for 13:30–15:00.
3. Approve the lecturer's request. LabMate approves that request and rejects the overlapping student request in one transaction.
4. Open **Lịch sử xử lý** (history) to check the decisions. The student sees the reason *Ưu tiên lịch giảng dạy* (teaching priority) in their own bookings.

The queue shows the newest submissions first. Managers choose which request to approve. Teaching priority determines the rejection reason when a lecturer's approved slot overlaps a student's request.

```mermaid
stateDiagram-v2
    [*] --> PENDING : Submit
    PENDING --> APPROVED : Manager approves
    PENDING --> REJECTED : Manager declines or another request wins the slot
    PENDING --> CANCELLED : Owner cancels before start
    APPROVED --> CANCELLED : Owner cancels before start
```

## Booking rules

| Rule | Behavior |
| --- | --- |
| Time window | Book a future slot up to 30 days ahead, between 07:00 and 21:00, in 30-minute increments. Each booking lasts 30–180 minutes. |
| Availability | Approved bookings block overlapping requests. Different people can request the same pending slot. A booking ending at 10:00 leaves 10:00 available. |
| Personal limits | Each person can have up to five pending or approved requests per day. Their own slots cannot overlap, even across rooms. |
| Room matching | Filter by capacity and required equipment. Among eligible rooms, prefer the smallest fit, then fewer overlapping pending requests. |
| Privacy | Students and lecturers see times and statuses on the shared calendar. Managers see the details needed for review. |
| Sessions | Sessions expire after 30 minutes of inactivity or 12 hours in total. Changing a password revokes existing sessions. |

## How it works

```mermaid
flowchart LR
    Browser["React 19 + Ant Design"] -->|"/api"| API["Express 5"]
    API --> Services["Authentication and booking rules"]
    Services --> Repos["Repositories"]
    Repos --> DB[("SQLite")]
    API --> Parser["Vietnamese request parser"]
    Parser -. "Optional inference" .-> Model["Local Qwen service"]
```

- [client/](client/) contains the React and Vite interface, calendar, request forms, approval queue, and account settings.
- [server/](server/) contains Express routes, role checks, business rules, SQLite repositories, and [automated tests](server/tests/).
- [ai/](ai/) contains synthetic training data, a local inference service, fine-tuning scripts, and evaluation tooling.
- [docs/](docs/) contains the [functional specification](docs/SYSTEM_SPECIFICATION.md), [design package](docs/design/README.md), and [Agile backlog](docs/agile/README.md). Most project documents are in Vietnamese.

### Vietnamese language support

Try entering *“Ngày mai từ 8h đến 10h, 20 người, cần máy chiếu”* (tomorrow from 08:00 to 10:00, 20 people, projector required). Review the parsed fields, complete the booking purpose, and submit the form.

The web app uses rule-based parsing by default. Set `LABMATE_LLM_URL` before launching the API to use a compatible inference endpoint such as `http://127.0.0.1:8001/v1`. If inference fails, the parser falls back to local rules. The API checks availability and permissions when the user submits a request.

The [fine-tuning project](ai/README.md) uses Qwen2.5-3B-Instruct with a QLoRA adapter for alternative time slots, purpose-based room advice, and multi-turn booking drafts. These three features are experimental. The current web app supports single-request parsing. Model weights and training checkpoints stay outside this repository.

## Development and verification

Run these commands from the repository root. If you skipped the launcher, install dependencies first with `npm.cmd --prefix server ci` and `npm.cmd --prefix client ci`.

| Command | What it checks |
| --- | --- |
| `npm.cmd --prefix server test` | Backend unit and integration tests with Vitest and Supertest |
| `npm.cmd --prefix client run build` | Frontend production build in `client/dist` |
| `npm.cmd --prefix server run check:client` | Scans the built frontend for known demo sign-in data. Run after the build. |
| `node docs/design/database/verify.mjs` | Checks the proposed V2 schema and sample migration using in-memory databases |

**Resetting the demo** clears all local demo bookings, account changes, and sessions. Stop the demo servers first. Run `.\reset.bat demo` only if you want to restore the seed data.

## Design and deployment status

The app runs on the [four-table SQLite schema](server/src/db/schema.sql). The [proposed V2 database](docs/design/DATABASE.md) contains 20 tables and an isolated migration prototype. The demo launcher keeps using the current schema.

| Design resource | Contents |
| --- | --- |
| [System diagrams](docs/design/LabMate.pdf) · [Editable draw.io file](docs/design/LabMate.drawio) | Architecture, roles, entity relationships, booking lifecycle, and approval sequences |
| [Use cases](docs/design/USE_CASES.md) | 26 use cases with role boundaries and acceptance scenarios |
| [V2 entity map](docs/design/diagrams/13-erd-overview.svg) · [Data dictionary](docs/design/DICTIONARY.md) | Proposed tables, keys, column definitions, and relationships |
| [Sprint 1 review](docs/agile/SPRINT-01-REVIEW.md) · [Development log](ailog.md) | Completed work, verification, and outstanding items |

LabMate is a local demo. The utilization endpoint still returns HTTP 501. Public deployment work includes HTTPS, browser session protection, rate limiting, backup and recovery drills, and concurrent approval tests. For a separate staging environment, follow the [manager bootstrap instructions](docs/agile/SPRINT-01-REVIEW.md) and use a dedicated database.
