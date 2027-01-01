# Vortex Couch

**Windows debugging** — Read [LIVE-TEST.md](LIVE-TEST.md) first. The current priorities are the live Continue and Pokémart failures. Use the folder containing this file as the project root.

Use English for the UI and Turkish for user-facing progress. The target is a 16:9 living-room display with Moonlight, Sunshine and DualSense. Keep the map native and preserve separate user confirmation for actions. Do not log credentials, read cookies, automate battles or issue game requests behind the user’s back.

Read README.md and START-HERE.txt. Run npm test and npm run smoke after changes. Never use personal sessions in automated tests. Preserve the offline fixture and isolated user data. Check the renderer at 1080p and 4K. Keep generated release and dist files out of source control.

The next priority is real Windows hardware validation, especially controller focus across transitions. Keep patches scoped to observed issues. Do not infer the live game state from the offline fixture.
