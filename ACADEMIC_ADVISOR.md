# AI Academic Advisor

Start MySQL and run `npm --prefix backend start` and `npm --prefix frontend run dev` in separate terminals. For Android, set `EXPO_PUBLIC_API_URL` in mobile/.env to the reachable backend URL and run `npm --prefix mobile run android`. A physical device needs a LAN-accessible host. Use HTTPS in production. Sign in as a Student and open Home.

Use the existing database. The only setup script for a fresh database is database/northstar_complete_setup.sql. The advisor reads the existing tables directly, including on installations without the history views. It uses published grades, enrolled attempts, credit weights and the backend grade scale. The previous GPA is the latest graded term preceding CURRENT_SEMESTER (default Fall 2026, matching the web default). Trend compares the latest two graded terms, including partial results. Target projections assume all new credits count toward GPA and no grades are replaced.

Set GEMINI_API_KEY and GEMINI_MODEL only in backend/.env. Restart the backend after changes. Use a Google project on the Free Tier with a supported model. The SDK uses the project's existing tier. It cannot guarantee free usage for a billing-enabled project. No billing changes or model substitutions are made.

All requests require an existing student session cookie or Android bearer token. Request paths start with /api/student/ai.

| Method | Path | JSON body |
| --- | --- | --- |
| GET | /analysis | None |
| POST | /suggestions | {} |
| POST | /study-plan | {} |
| POST | /chat | {"message":"How can I prepare for exams?"} |
| POST | /target-cgpa | {"target":3.5,"credits":15} |

The chat maps each question locally to one of a few study topics. It does not send raw messages, conversation history, files, or database fields to Google. Each answer is independent. Only a fixed fictional prompt is sent on demand. Local tips are in `local` and optional generic Gemini text is in `ai`. Missing credentials, timeout, provider errors and quota exhaustion return local advice. The model has 25 seconds to respond.

Per server process, generic responses are cached for one hour by topic. Simultaneous requests share a single provider call. Provider errors pause new calls for 30 seconds or five minutes for invalid requests, authentication and quota errors. Each student has 10 advice requests and 60 local requests per minute. Additional requests receive HTTP 429. These limits reset on restart.

Run `npm --prefix backend test`, `npm --prefix frontend test`, `npm --prefix frontend run build`, `npm --prefix mobile test` and `npm --prefix mobile run test:unit`. Tests use fictional inputs and mocked generation.
