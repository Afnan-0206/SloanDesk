# SloanDesk — a calmer desk for developers

SloanDesk is a browser-based developer productivity demo. Paste a messy conversation, Git log, meeting request or file list into focused tools and get a draft to review. It was created for the 2026 DEV Hacktoberfest “Slow & Steady” challenge.

## Explore the desk

| Tool | What it can do |
|---|---|
| Conversation condenser | Heuristic chat triage and canned response suggestions |
| Standup generator | Format commit fragments into a standup draft |
| Diplomatic decliner | Draft editable responses to requests |
| Folder clutter tamer | Categorize names and propose a PowerShell script; review it before any filesystem action |
| Sloth sanctuary | Optional browser-generated ambient sound and a sample story |

The standard mode is local rule-based generation, not guaranteed live AI inference. Suggestions can be generic or wrong; verify them against the input before sending. The engine options and local daemon connection indication do not establish that a particular output came from a live model. The default UI uses local system fonts; optional engine options may involve a local daemon, and no strict air-gap guarantee is made. Estimated “time saved” indicators are illustrative rather than measured usage statistics.

## Run locally

This is a static HTML/CSS/JavaScript app; no backend or keys are required for the standard mode.

```sh
python -m http.server 3000
```

Open `http://localhost:3000`. Choose a tool, use the supplied sample or paste non-sensitive input, and review the generated result. It does not automatically send messages or move files. Never execute an unreviewed generated script.

## Source and verification

- `index.html` — application structure, tool navigation and inputs.
- `index.css` — responsive desk styling.
- `app.js` — local feature implementations and Web Audio logic.
- `test_suite.js` — historical sample checks, not a complete production test suite.
- `npm test` runs the actual-source clutter-planning regressions introduced in [pull request #1](https://github.com/Afnan-0206/SloanDesk/pull/1). The generated script defaults to preview; it requires explicit `-Apply` to move files. Review the script and use a regular folder you control without concurrent changes. The generated script rejects reparse-point paths and does not overwrite an existing destination. On Windows, the test suite also runs PowerShell against synthetic temporary files to verify preview, apply, existing-destination preservation and junction rejection; this runtime test is skipped on other platforms.

For basic local verification use `node --check app.js` and open the app at desktop/mobile widths; check every output and optional audio controls. The app is a demo, not an autonomous agent or a guarantee of safe script execution.

Original contest documentation: [CHALLENGE_README.md](CHALLENGE_README.md) and [SUBMISSION.md](SUBMISSION.md). License: [MIT](LICENSE).
