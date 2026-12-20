<div align="center">
  <img src="docs/banner.svg" alt="EduVia — School management, connected." width="100%" />
</div>

# EduVia

**Portfolio demo for K–12 school management.** Explore the same fictional school as a Teacher, Student, Parent, Principal, Admin or Super Admin. The demo supports assignments and submissions, attendance, grades, behaviour notes, messages, calendars, reports and simulated subscriptions. It is not a production student information system.

## Try it now without an account

Use Node.js **24.24.0** (the version pinned for Render). From the project folder:

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000), select **Get started**, choose a role and sign in to the fictional account. Without credentials the demo uses memory, so restarting the server starts over. To use a database locally, copy `.env.example` to `.env` and fill in both values. Never commit `.env`.

## Show the demo in three minutes

1. **Teacher → Assignments → New record:** create a Grade 7A assignment. Choose **7A** so the sample student can see it.
2. **Switch account → Student → Submissions → New record:** select that assignment and submit a sample response.
3. **Switch account → Teacher → Submissions:** find and review the response. Switch to **Parent** to show the sample family's grades and attendance, or **Principal → Reports** to export a CSV.

Switching roles in the same tab keeps the workspace. Use a separate browser profile or private window for a separate demo. **Admin → Reports → Reset demo data** resets only the current workspace. The hosted app uses MongoDB, so demo data survives a server restart within the eight-hour workspace lifetime. Expired workspaces are inaccessible and are automatically cleaned up by MongoDB.

## Deploy the demo on Render

The [Render Blueprint](render.yaml) configures a single Node web service on the **Free** plan. No separate frontend service, disk, or build setup is needed.

1. Create a MongoDB Atlas cluster and a dedicated database user with **readWrite** access to the `eduvia_demo` database only. Copy the driver's connection URI and replace the password placeholder. Percent-encode any reserved characters in your database password. Do not use an Atlas account password.
2. Generate a private value for `JWT_SECRET` on your own computer. Copy the output directly into Render; keep it out of GitHub and chat.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

3. Sign in to [Render](https://dashboard.render.com/). Choose **New → Blueprint**, connect `TheGroveWay/EduVia` on `main`, and supply the two requested values: `MONGODB_URI` and `JWT_SECRET`. Render injects environment variables; **do not upload an .env file**.
4. In the new Render service, open **Connect → Outbound** and add the listed IP ranges to the [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/). The initial deploy can fail until that rule is in place. After Atlas shows the entries as active, redeploy on Render. For testing locally against Atlas, allow your local public IP separately. Do not use a blanket `0.0.0.0/0` allowlist.
5. Open the service's URL and check `/healthz` returns `{"status":"ok"}`, then run through the three-minute demo above before sharing. Render Free can take longer on the first request after being idle.

The Blueprint build command is `npm ci --omit=dev`; the start command is `npm start`. The service listens on Render's assigned port. If startup fails, check both environment variables, then the Atlas database-user permissions and network access. Use the [Render outbound IP guide](https://render.com/docs/outbound-ip-addresses) to find the ranges.

## Testing

- `npm test`: API checks for all six roles, classroom and family visibility, teacher/student handoff, workspace isolation, and production configuration.
- `npm test` with `TEST_MONGODB_URI` pointing to a **disposable test MongoDB instance**: repeat the workflow with real MongoDB and verify data remains after an app restart. The test uses the `eduvia_demo` database; do not point it at the hosted demo database.
- `npx playwright-core install chromium --only-shell`, then `npm run test:browser` with the app running: test the assignment handoff through the UI and verify a second mobile-sized browser session sees only its own records. Override the target with `DEMO_URL` or the Chromium executable with `BROWSER_EXECUTABLE`.
- The [GitHub Actions checks](.github/workflows/test.yml) run both API and browser tests against a disposable MongoDB service.

## Demo boundaries

Use fictional records only. Anyone with the demo link can choose any fictional role in their own workspace; JWT role sessions do not make this a real identity or student-records system. The demo does not process payments, send email, or support production school onboarding. The original JSON prototype files are not migrated. Data and role choices made by one workspace do not affect another.

**Christann Groves** · Software Engineering Technology · [Portfolio](https://github.com/TheGroveWay)
