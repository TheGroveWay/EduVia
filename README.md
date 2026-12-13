<div align="center">
  <img src="docs/banner.svg" alt="EduVia — School management, connected." width="100%" />
</div>

# EduVia

**Status:** Functional local prototype · **Focus:** Software engineering, systems analysis and education technology

## Overview

EduVia explores how a unified K–12 school management platform can simplify academic administration and communication. I approach the project through requirements analysis, role-based workflows, responsive interface design and API development.

## Core capabilities

| Area | Prototype functionality |
|---|---|
| Administration | Student, staff and class records; attendance and grades |
| Teaching & learning | Assignments, submissions and academic progress |
| Family engagement | Parent access, announcements and calendar |
| Leadership | Academic reports and simulated school subscriptions |

## Technology stack

JavaScript · CSS · Node.js HTTP/REST API · JSON persistence

## Architecture

```mermaid
flowchart LR
 U[Six demo roles] --> UI[Responsive web interface]
 UI --> API[Node.js REST API]
 API --> R[Role checks]
 R --> DB[(Local JSON store)]
```

## Run the demo
Requires Node.js 20+ and VS Code. No MongoDB, Render, cloud account, API keys or package installation required.

1. Open this folder in VS Code.
2. Open the integrated terminal.
3. Run `npm start`.
4. Open http://localhost:3000.
5. Select one of six fictional demo accounts.

For automatic restart during development, use `npm run dev`. Stop with Ctrl+C.

## Demo walkthrough
- Admin: add a student, staff member or class; record attendance; enter a grade.
- Teacher: create a Grade 7 assignment.
- Student: submit a response under Submissions.
- Parent: review Amelia Brown's attendance, grades and behaviour notes.
- Principal: review academic performance and export reports.
- Super Admin: manage school subscriptions (simulated, no payment processing).
- Send announcements using Messages and schedule school events in Calendar.
- Admin can restore sample records from Reports → Reset demo data.

## Implementation details
Vanilla JavaScript, responsive CSS, Node.js HTTP/REST API, JSON persistence in `data/store.json`. The server creates the data directory on first launch. Demo session tokens are held in memory. Role checks are enforced by the API. Data is fictional and local only; the data directory is excluded from Git.

## Testing & quality
`npm test` runs isolated integration tests against an ephemeral local API server.

## Scope & limitations
This is a portfolio/demo prototype, not a production student information system. Authentication is intentionally passwordless for demonstrations; the parent and student accounts represent one sample family. Subscription management is simulated. No real payments, email delivery, file attachments, multi-school data isolation or production privacy/security controls. Replace demo authentication and storage before handling real student data.

## Visual design
The demo uses EduVia's original connected UX design (navy #0e1f3d, warm ivory #fbfaf2, beige #f5eddb, role-specific accents). The welcome, role selection, demo sign-in and connected role dashboards follow the original Figma direction. The Inter/system sans-serif style matches the later Figma screens, with a dependency-free local fallback. The demo retains the existing functional API rather than implementing production registration or verification.

## Roadmap

- Evaluate production authentication, database persistence and multi-school isolation.
- Validate accessibility and role-based authorization before handling real data.
- Expand deployment and integration testing.

---

**Christann Groves** · Software Engineering Technology student & multidisciplinary technology professional · [Portfolio](https://github.com/TheGroveWay)
