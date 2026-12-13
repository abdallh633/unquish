# Step XX Report — <step name>

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)
Things only the owner can do: logins, secrets in the GitHub UI, Cloudflare settings, real-phone tests. Numbered, with exact clicks/commands. Write "None" if there are none.
**Never** ask for a token or secret to be pasted into a chat.

## 1. Status
- Overall: ✅ Complete / ⚠️ Partly complete (which parts are done) / ❌ Blocked
- Date:

## 2. What was built
Short bullet list of the features and modules done in this step.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| | |

## 4. Acceptance criteria
Copy each criterion from the step file and mark it:
- [x] criterion… (how it was checked)
- [ ] criterion… (why it's not done)

## 5. Test results
- Unit + fuzz tests: X passed / Y failed (`npm test`)
- Typecheck: clean / errors (`npm run typecheck`)
- Lint: clean / issues (`npm run lint`)
- Build: OK / failed (`npm run build`)
- E2E (Playwright): X passed / Y failed (`npm run test:e2e`), or "not yet"
Paste the short summary lines of the test output here.

## 6. Deviations from the plan
Anything done differently from the step file, `PROJECT_PLAN.md` or `DESIGN.md`, and why. Write "None" if there aren't any.

## 7. Important decisions and details for the next step
Things the next step must know: exported function names and signatures, data shapes, file paths, npm scripts, config choices, CSP changes.

## 8. Known issues / TODO
Bugs, shortcuts, things left for later.

## 9. Current project tree
Output of a tree view (exclude `node_modules`, `dist`, `.git`, `test-results`, `playwright-report`), max 3 levels deep.

## 10. Versions
Node, npm, Python, and the main packages with exact installed versions (vite, typescript, vitest, fast-check, @playwright/test, @axe-core/playwright, eslint, lucide, fonts, and — when added — zxing-wasm, tldts).

## 11. Suggested commit message
`type: message`
