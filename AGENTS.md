# Project Architecture - Salud Interna web app
Web app for health clinic management.

## Core Tech Stack
- **Frontend & Backend:** Next.js
- **Database:** Supabase
- **Deployment:** Vercel

## Constraints & Rules

- **Security:** Never expose API keys in client components. All calls to any third-party paid/authenticated API must route through backend Vercel Serverless Functions (`/api/*`), which inject environment secrets and sanitize user input before forwarding.
- **Styling:** Always use standard Tailwind CSS.
- **Package Management:** Use `npm`.
- **Testing:** For each feature implemented write and perform unit, integration and end-to-end tests. For each change done, perform the existing tests. Use `Playwright` for end-to-end testing. Verify both business logic and user flows.

## Development
- The Antigravity IDE tool is being used on macOS.

## Style Rules
- All the UI text and labels must be in spanish.
- Amounts of money will be in Guatemalan Quetzales (GTQ / Q). If needed use the symbol `Q` for currency.
- Do not put `Guatemala` or `GTQ` or `Q` unnecessarily in the UI. This information is provided for context, but should not appear on the UI if it is not strictly needed.
- All the comments, documentation, and commit messages must be in english.
- Make the frontend look good: prefer a simple, modern and responsive design. The web app will be used both in computers and phones.
- Do not use excessive animations or transitions.
- Do not use emojis or non-standard characters, use simple svg icons instead.
- Do not use redundant chips/pills/badges in the UI.
- Never invent or display tags, badges, or chips for internal mechanisms, input methods, or technical states.
- Keep headers and summaries focused. Avoid adding redundant status pills or informational chips unless explicitly requested in the user story.

## Version Control Rules
- Clearly mark the finished features with `[x]` in `FEATURES.md` or `USER_STORIES.md`.
- After each feature has been completed, reviewed and aproved by the user, stage and commit your changes (`git add .` and `git commit`).
- Use the Conventional Commits specification for the message (e.g., `feat(recipe): implement ingredient calculation`, `fix(layout): adjust listview padding`).
- Summarize the commit based on the specific feature or functionality completed and the actual diff of the code.
- When the user instructs you to use multiple branches for development, only perform what you are instructed to. Do not auto merge branches without the user's explicit instruction.

## Markdown files
- Never modify the `PROMPTS.md` file. This file is a personal history of my most relevant prompts, so other team members can check them later. It should never be auto updated after I prompt the model.
- The folder `docs/doctor` will include all the information we have gotten from the doctor. These documents can be used as reference for the development of the web app. These documents should never be modified by the agent.
- The folder `docs/dev` will include all the information relevant to de development of the web app. The agent can only modify those documents if it is explicitly instructed to do so.