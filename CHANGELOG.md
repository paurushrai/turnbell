# Changelog

## [1.1.0](https://github.com/paurushrai/turnbell/compare/turnbell-v1.0.2...turnbell-v1.1.0) (2026-12-20)


### Features

* **cli:** add a help screen a first-time user can read ([#21](https://github.com/paurushrai/turnbell/issues/21)) ([352a1a5](https://github.com/paurushrai/turnbell/commit/352a1a5765b18a69afceff61fa68557e88fbee32))
* **core:** name the repo when a session runs in a linked git worktree ([#15](https://github.com/paurushrai/turnbell/issues/15)) ([7fd5e70](https://github.com/paurushrai/turnbell/commit/7fd5e70ee9de34dacbdb6028ca6cc07a5b8cccb7))
* **doctor:** stop showing agents you do not use as failures ([#24](https://github.com/paurushrai/turnbell/issues/24)) ([30d92d9](https://github.com/paurushrai/turnbell/commit/30d92d99ceb932304db3189b7bdc01bdd2f8a4fa))
* **init:** ask the setup questions in plain words ([#23](https://github.com/paurushrai/turnbell/issues/23)) ([38c1b99](https://github.com/paurushrai/turnbell/commit/38c1b990a64a878d37f33162c3581710e48ddaa8))
* **notify:** optional quiet alert when the host app is already in front ([#17](https://github.com/paurushrai/turnbell/issues/17)) ([12e4731](https://github.com/paurushrai/turnbell/commit/12e4731e7394c2e67e7f0d73fb4b4bab8d6c4979))
* **readaloud:** open the preview where the session is running ([#18](https://github.com/paurushrai/turnbell/issues/18)) ([9884ef9](https://github.com/paurushrai/turnbell/commit/9884ef90d5c2dbfeb66af4d39e0467a9d1d5d8f2))
* **test:** say what the test alert set off ([#22](https://github.com/paurushrai/turnbell/issues/22)) ([e916e1c](https://github.com/paurushrai/turnbell/commit/e916e1c7539959b1c2189c96ad797fdb613aa077))
* **voice:** read run-together project names as the words they are made of ([#20](https://github.com/paurushrai/turnbell/issues/20)) ([496ccb8](https://github.com/paurushrai/turnbell/commit/496ccb8e9cf1468f541427fa86aafb874c2fb024))


### Bug Fixes

* **claude-code:** hold the done bell while a background shell is running ([#16](https://github.com/paurushrai/turnbell/issues/16)) ([e42f677](https://github.com/paurushrai/turnbell/commit/e42f677e1cfcbeec98bbb1f2934ae1488d8ec2ae))
* **claude-code:** stay silent for headless sessions ([#14](https://github.com/paurushrai/turnbell/issues/14)) ([e8b5854](https://github.com/paurushrai/turnbell/commit/e8b5854bf9673fd62cfc5205e3c841e9cfe89dd8))

## [1.0.2](https://github.com/paurushrai/turnbell/compare/turnbell-v1.0.1...turnbell-v1.0.2) (2026-09-13)


### Bug Fixes

* **voice:** fix mispronunciation and clipped audio for spoken lines ([#8](https://github.com/paurushrai/turnbell/issues/8)) ([bc13f1a](https://github.com/paurushrai/turnbell/commit/bc13f1a3249b4b07cd8b60da1dfc9b50bda1ceae))

## [1.0.1](https://github.com/paurushrai/turnbell/compare/turnbell-v1.0.0...turnbell-v1.0.1) (2026-09-13)


### Bug Fixes

* **deps:** bump vitest to v5, clear nanoid/postcss/vitest-mocker CVEs ([7bc61e1](https://github.com/paurushrai/turnbell/commit/7bc61e126b9c8dbc1fd7ca52fdd35eb89388bbf3))
* **deps:** override transitive esbuild to 0.28.1+, clear last CVE ([1371ebf](https://github.com/paurushrai/turnbell/commit/1371ebf6001a0e2619e53144547e669e3fda7e98))

## 1.0.0

Initial public release of **turnbell** — voice, desktop, and webhook notifications for CLI coding agents.

turnbell is the continuation of the project previously published as `hollr-cli`, released under a new name. If you used `hollr-cli`, see [Migrating from hollr](README.md#migrating-from-hollr): install turnbell and your existing hooks keep working through a compatibility alias while you switch.

### Highlights

- Announces the moment your CLI coding agent finishes a turn or needs your input — voice, desktop notification, sound, and/or webhook.
- First-class integrations: Claude Code, Codex, Gemini CLI, Copilot CLI, Cursor, opencode, Antigravity, and Amp, plus a universal `turnbell run` wrapper for any command.
- Local-first, zero telemetry; the only off-device traffic is webhooks you configure (metadata-only payload).
- Reversible wiring: every change is previewed before writing, and `turnbell uninstall` removes only what turnbell added.
- Backward compatibility for `hollr-cli` users: a `hollr` alias keeps existing hooks firing, `~/.config/hollr` auto-migrates to `~/.config/turnbell`, and `turnbell init` cleans up legacy wiring.
