# turnbell

**Your AI coding assistant tells you, out loud, the moment it is done or needs you.**

> turnbell was previously named **hollr**. Same tool, new name. If you installed
> `hollr-cli`, see [Migrating from hollr](#migrating-from-hollr).

## What it is, in one minute

AI coding assistants such as Claude Code and Codex work on a task for minutes at
a time. People either sit and watch the screen, or switch to something else and
come back late. Both waste time.

turnbell fixes the handover. When the assistant finishes, or stops to ask a
question, your computer says so aloud and shows a notification. You can also
have it message your phone.

| | |
|---|---|
| **What you get** | A spoken line such as "Claude Code response is ready in my app", a desktop notification, and optionally a phone or chat message. |
| **Who it is for** | Anyone who runs an AI coding assistant in a terminal and does other work while it runs. |
| **What it costs** | Nothing. It is free and open source (MIT licence). |
| **Time to set up** | About five minutes. |
| **Works with** | Claude Code, Codex, Gemini CLI, Copilot CLI, Cursor, opencode, Antigravity and Amp. Any other command through `turnbell run`. |
| **Runs on** | macOS (stable). Linux and Windows are beta. |

### Is it safe to install?

Short answers for a team lead or an IT reviewer.

| Question | Answer |
|---|---|
| Does it send our code anywhere? | No. Voice, notifications and sound all happen on your own computer. |
| Does it need an account, a licence key or an API key? | No. |
| Does it collect usage data? | No. There is no telemetry. |
| Does anything ever leave the computer? | Only if you add a phone or chat alert yourself. That message has six fields: a version number, the time, the assistant's name, the event, the project folder name and a short status line. Never code, file paths or the assistant's reply. See [Privacy](#privacy). |
| What does it change on the computer? | It adds a small entry to each assistant's own settings file, so the assistant calls turnbell when it finishes. Setup offers to show you exactly what changed and asks whether to keep it. |
| Does it keep running in the background? | No. There is no always-on service. It starts when an assistant finishes and exits within moments, or after at most two minutes when it is waiting for a background job to end. |
| Can it be removed cleanly? | Yes. `turnbell uninstall` removes only what turnbell added and leaves your own edits alone. |

## Install

You type the commands below into a **terminal**, the text window where you
already run your coding assistant. On a Mac, open the app called Terminal. On
Windows, open PowerShell.

**Before you start** you need two things:

1. A coding assistant already installed, for example Claude Code.
2. Node.js version 20 or newer. Step 1 checks this.

### Step 1: check Node.js

```bash
node -v
```

You should see a version number starting at `v20` or higher. If you see
`command not found`, or a lower number, install the "LTS" version from
[nodejs.org](https://nodejs.org), then close the terminal and open it again.

### Step 2: install turnbell

```bash
npm install -g turnbell
```

It takes a few seconds and ends with a line like `added 7 packages`. Check that
it worked:

```bash
turnbell --version
```

### Step 3: set it up

```bash
turnbell init
```

turnbell asks a few questions. Move with the arrow keys and press Enter to
accept. For a first run, the suggested answer is always the one already
selected, so you can press Enter all the way through.

| It asks | What it means | Suggested first answer |
|---|---|---|
| Which coding agents should turnbell alert you about? | The assistants it found on your computer are already ticked. | Press Enter |
| Keep these changes? | It has added its entry to that assistant's settings. You can ask to see exactly what changed first. Answer no and the change is undone. | Yes |
| When should turnbell speak up? | In every project, or only in the ones you switch on. | In every project |
| When an agent finishes its reply, turnbell should | Say one short line, read the whole reply aloud, show a notification only, or do nothing. | Say one short line |
| When an agent stops to ask you something, turnbell should | The same choices, for when the assistant is waiting for your answer. | Say one short line |
| When an agent hits an error, turnbell should | The same choices, for errors. | Show a desktop notification |
| Choose from installed voices? | Pick a specific voice, or use your computer's default. | No |
| Alert sound | A short sound before the voice. | Leave blank |
| Quiet hours | Hours when the voice stays silent, such as 22:00-08:00. | Leave blank |
| Add a webhook? | A message to your phone or a chat channel. You can add this later. | No |
| Preview it now? | Plays a test alert. | Yes |

In a hurry? `turnbell init --yes` skips the questions and uses these answers.

### Step 4: check that it works

```bash
turnbell test
```

You should hear "turnbell response is ready in" followed by the folder name,
and see a notification. The command also prints what it did:

```text
Speaking the test alert aloud.
Sent a desktop notification.
Heard or saw nothing? Run `turnbell doctor`.
```

### Step 5: carry on as usual

Start your coding assistant the way you always do and give it a task. When it
finishes or needs you, turnbell tells you. There is nothing else to run.

Useful later:

- `turnbell help` lists every command in plain words.
- `turnbell status` says whether turnbell is on in the current folder, and why.
- `turnbell init` can be run again at any time to change your answers.

## If something goes wrong

| What you see | What to do |
|---|---|
| `node: command not found` | Node.js is not installed. Install the LTS version from [nodejs.org](https://nodejs.org), then reopen the terminal. |
| `npm` stops with `EACCES` or "permission denied" | Your Node.js install does not let you add global tools. Follow npm's guide: [Resolving EACCES permissions errors](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally). |
| `turnbell: command not found` after installing | Close the terminal and open a new one. If it still fails, run `npm install -g turnbell` again and read the last lines for an error. |
| `turnbell is not set up yet` | Run `turnbell init`. |
| The test ran but you heard nothing | Check the volume, then run `turnbell doctor`. It lists anything missing and the command that fixes it. |
| The test ran but you saw no notification | Check that Do Not Disturb or a Focus mode is off. On a Mac, open System Settings, Notifications, and allow notifications for Script Editor, which is the app macOS shows them under. |
| `Nothing was played` | turnbell is switched off or quiet in this folder. `turnbell status` says which, and `turnbell on` or `turnbell quiet off` turns it back on. |
| The assistant finishes but nothing happens | Run `turnbell init` again and make sure that assistant is ticked. Some assistants need one extra step, listed under [Agent support](#agent-support). |
| It talks too much | `turnbell quiet 30m` silences everything for 30 minutes. `turnbell off` silences the current folder. |
| You want it gone | `turnbell uninstall`, then `npm uninstall -g turnbell`. |

Still stuck? Open an issue at
[github.com/paurushrai/turnbell/issues](https://github.com/paurushrai/turnbell/issues)
and paste the output of `turnbell doctor` and `turnbell status`.

## Words used on this page

| Word | Meaning |
|---|---|
| Terminal | The text window where you type commands. Terminal on a Mac, PowerShell on Windows. |
| Coding agent, or assistant | An AI tool that writes and changes code for you, such as Claude Code or Codex. |
| Hook | A setting in an assistant that says "run this command when I finish". turnbell adds one for you. |
| Read-aloud | turnbell speaks the assistant's whole reply, not only a short "it is done" line. |
| Webhook | A web address that turns a message into a phone or chat notification, such as ntfy, Pushover or Slack. |
| Quiet hours | A daily time window when the voice stays silent. |

The rest of this page is reference detail. You do not need it to get started.

## Migrating from hollr

turnbell is the same tool as **hollr** (npm: `hollr-cli`), renamed. Upgrade:

```bash
npm rm -g hollr-cli
npm i -g turnbell
turnbell init        # re-wires hooks to the new name, cleans old hollr entries
```

Everything is handled for you:

- **Old hooks keep working.** turnbell ships a `hollr` bin alias, so hooks
  already wired into your agents keep firing (with a one-line rename notice on
  stderr) until you re-run `turnbell init`.
- **Config migrates automatically.** `~/.config/hollr` is moved to
  `~/.config/turnbell` on first run; a `$HOLLR_HOME` override is still honored.
- **Re-wiring replaces, never duplicates.** `turnbell init` removes old
  `hollr emit …` hook entries, `hollr.*` command/plugin files, and the old
  read-aloud memory block as it writes the new ones, so there are no double notifications.
- **`turnbell uninstall` also cleans hollr-era wiring**, so a full removal works
  even if you never re-ran init.

## Turning it on and off

At setup, turnbell asks whether it should notify you **in every project** or
**only in projects you turn on**. You can change your mind per project or pause
everything for a while:

| Want | Command |
|------|---------|
| Turn turnbell on for this project | `turnbell on` |
| Turn it off for this project | `turnbell off` |
| Quiet everywhere for a bit | `turnbell quiet` · `turnbell quiet 30m` |
| Turn quiet back off | `turnbell quiet off` |
| See what turnbell is doing and why | `turnbell status` |

`turnbell quiet 30m` comes back on by itself after 30 minutes; a bare `turnbell quiet`
stays quiet until you run `turnbell quiet off`.

### Quiet while you are already looking

A spoken "response is ready" adds little when the terminal or editor running the
agent is the app in front of you. To drop the voice and sound in that case and
keep only the desktop banner, set this in `~/.config/turnbell/config.json`:

```json
{ "notify": { "whenFocused": "quiet" } }
```

The default is `"alert"`, which changes nothing. Limits worth knowing:

- **App-level, not window-level.** With several windows of the same app open,
  turnbell cannot tell which one is in front. That is why the banner stays: it
  names the project that finished.
- **macOS only.** On Linux and Windows the setting has no effect yet.
- **Read-aloud is never silenced**, since that speech is the response itself.
- A session inside tmux, or one running in the background, counts as not in
  front and alerts in full.

No Accessibility or Automation permission is needed.

## Agent support

Each integration is defined by what the agent's own hooks can actually deliver.
This table reflects the shipped adapter capabilities, not aspirations.

| Agent | done | blocked | read-aloud | slash cmd | Notes |
|---|:---:|:---:|:---:|:---:|---|
| **Claude Code** | ✅ | ✅ | ✅ | `/turnbell` | Reference integration; read-aloud from the JSONL transcript. |
| **Codex** (OpenAI) | ✅ | ✅ | ✅ | no | `notify` for done + read-aloud; `hooks.json` PermissionRequest for blocked (needs one-time trust in Codex). |
| **Copilot CLI** (GitHub) | ✅ | ✅ | ✅ | no | `agentStop` + notification hooks. |
| **Gemini CLI** (Google) | ✅ | ✅ | ✅ | `/turnbell` | `AfterAgent` done, `Notification` blocked. |
| **Antigravity** (agy) | ✅ | no | no | no | Announce-only: no needs-input event, opaque transcript. |
| **Cursor** (cursor-agent) | ✅ | no | no | no | Native stop-hook announce; blocked + read-aloud come via `turnbell run`. |
| **opencode** (sst) | ✅ | ✅ | no | no | Plugin bridges `session.idle` (done) + `permission.asked` (blocked); read-aloud off (opaque storage). |
| **Amp** (Sourcegraph) | ✅ | no | no | no | Announce-only via Amp's built-in notifications + `turnbell run`; not auto-wired. |
| **`turnbell run`** (wrapper) | ✅ | no | ✅ | no | Universal fallback for *any* command: done/error on exit. Cursor stream read-aloud via `--announce-stream cursor`. |

Read-aloud speaks the agent's last response. "blocked" fires when the agent is
waiting on your input. "no" means the agent's surface doesn't expose that
signal, not that turnbell chose to omit it.

Alerts name the project by its folder: "Claude Code response is ready in my
app". In a linked git worktree the folder is usually named after a branch, so
the alert leads with the repo it belongs to: "…ready in my app, worktree fix
auth". This applies to every agent that reports a working directory.

**Platform status:** macOS is stable. **Linux and Windows are beta**: voice,
desktop notifications, and sound are implemented but not yet
hardware-end-to-end verified.

> Locally verified against a real install: Claude Code. The Codex, Copilot,
> Gemini, opencode, Amp, and Cursor integrations were built against their
> published hook/config docs.

### Read-aloud "speakable mode"

When you pick **read-aloud** for the `done` event during `turnbell init`, turnbell can
add a small, clearly-marked instruction to each supported agent's global memory
file (Claude Code `~/.claude/CLAUDE.md`, Codex `~/.codex/AGENTS.md`, Gemini
`~/.gemini/GEMINI.md`). It asks the model to keep its final message speakable and
to write code or dense detail to a temp `.md` file it opens with your chosen
markdown command instead of speaking it.

- **Only three agents** support this today: **Claude Code, Codex, Gemini** (the
  ones with a global standing-instructions file). Other agents don't offer it.
- **Opt-in**: offered only when read-aloud is your `done` mode, only for agents
  you wire.
- **Reversible**: it's a marked block; re-running `turnbell init` with read-aloud
  off removes just that block and leaves the rest of your file untouched.
  `turnbell uninstall` reverses everything turnbell wired.
- **Best-effort, not a guarantee**: it's a prompt *nudge*. The model decides
  whether to comply; it may still speak something technical, or over-use files.
- **turnbell opens the file where you are working**: the model runs
  `turnbell open <file>`, which picks the opener for that session:
  1. the command you configured at setup, if you changed it from the default;
  2. otherwise your editor, when the agent runs in its terminal (Zed today);
  3. otherwise the system default viewer (`open`, `xdg-open`, `start`).

  In VS Code or Cursor, set the command to `code` or `cursor` to open the file
  in that editor.
- **Zed: the file goes to the session's window, if macOS allows it.** Zed's CLI
  opens a file in whichever Zed window was last active, which is the wrong one
  when several projects are open. turnbell brings the session's window forward
  first, finding it by its title (the project folder name). That needs
  Accessibility permission for Zed. turnbell checks for it silently and never
  asks: without it, the file opens where Zed puts it.
- **Rendered or raw is up to the app**: turnbell can't force a rendered
  preview.
- **Tidy, within its own directory**: temp files under
  `~/.config/turnbell/readaloud/` are auto-removed after 24h. If the model ignores
  that location and writes elsewhere, turnbell can't clean those up.

## How project names are spoken

A voice engine reads a run-together folder name as one unknown word and
guesses. turnbell hands it the words the name was built from instead. Only the
spoken text changes: notifications, the event log and webhook payloads keep the
name as written.

| Folder | Spoken as | Why |
|---|---|---|
| `monostart` | mono start | two known words |
| `okmary` | O K mary | an initialism joined to a word |
| `kyroniqtech` | kyroniq tech | a made-up stem, then a common word |
| `canvas-lms` | canvas L M S | no vowel, so it is spelled out |
| `MonoStart` | Mono Start | camel case |
| `together` | together | a real word is never split |
| `testlify`, `kyroniq` | unchanged | not built from words |

When turnbell is not sure, it leaves the name alone. A wrong split sounds worse
than none.

**Fix one yourself.** Add the word and how to say it to
`~/.config/turnbell/config.json`. It applies everywhere turnbell speaks:

```json
{ "voice": { "pronunciations": { "kyroniq": "kai ron ick", "monostart": "monostart" } } }
```

Mapping a name to itself, as with `monostart` above, switches its split off.

Limits:

- **English only.** The word list is English, so names built from words in
  other languages are left as written.
- **A made-up word after a real one is not split** (`testlify` is not
  "test lify"). Add a pronunciation if you want one.
- **Developer jargon missing from the dictionary can split oddly** when it
  happens to be made of smaller words. A pronunciation entry fixes it.
- **How a split sounds is up to your voice.** turnbell picks the words; it
  cannot hear the result.
- The word list adds about 180 kB to the download. It is derived from
  [SCOWL](http://wordlist.aspell.net/); see `NOTICE`.

## Webhooks

Get pinged on your phone or a chat channel when an agent finishes. turnbell
supports four providers:

- **ntfy**: push to the ntfy app/self-hosted server.
- **pushover**: Pushover push notifications.
- **slack**: Slack incoming webhook.
- **generic**: raw JSON POST to any endpoint you control.

Configure targets in `turnbell init`. Each target has a `name`, `provider`, `url`,
the `events` it fires on (`done` / `blocked`), and optional auth `headers`.
`https://` is required; plain `http://` is rejected unless you opt in with
`allowHttp`. Targets with auth headers cause the global config to be chmod'd to
`0600`.

### The payload is metadata only

The webhook sink is the *only* part of turnbell that touches the network, and it
has a single serializer that emits exactly six fields and nothing else:

```json
{
  "v": 1,
  "ts": "2026-07-11T18:32:04.512Z",
  "agent": "claude-code",
  "event": "done",
  "project": "my project",
  "summary": "turnbell test"
}
```

It **never** sends your working directory, your code, or the agent's response.
`project` is only the basename of the folder (dashes/underscores turned into
spaces for speaking); in a linked git worktree it is two basenames, the repo's
folder and the worktree's (`my app, worktree fix auth`). `summary` is the short
status line the agent supplied.
Provider bodies (ntfy title, Slack text, etc.) are derived from these same
fields. There is no other path off the machine.

Preview and test before you trust it:

```bash
turnbell test --show-payload   # print the exact off-machine payload, send nothing
turnbell test --webhook        # fire your configured webhook targets for real
turnbell test                  # drive the local sinks (voice + desktop notify)
```

## Hotkeys: control read-aloud

Read-aloud can run long. turnbell exposes `pause` / `resume` / `stop` so you can
bind them to system hotkeys:

- **macOS**: create Shortcuts in Shortcuts.app that run `turnbell pause`,
  `turnbell resume`, and `turnbell stop`, then assign each a keyboard shortcut.
- **Linux**: bind `turnbell pause` / `turnbell resume` / `turnbell stop` to keys in your
  desktop environment's keyboard settings (GNOME/KDE custom shortcuts).
- **Windows**: use AutoHotkey to map keys to the commands. **Windows is
  stop-only**: `turnbell stop` works, but there is no pause/resume (no `SIGSTOP`
  equivalent for the speech process).

## Command reference

| Command | What it does |
|---|---|
| `turnbell help` | List every command in plain words. A bare `turnbell` prints the same screen. |
| `turnbell init` | Interactive setup wizard: detect agents, wire hooks, configure sounds/webhooks. |
| `turnbell uninstall` | Reverse every wiring turnbell made. It surgically removes only turnbell's own entries from shared files (your later edits survive) and deletes files turnbell created. |
| `turnbell emit` | Internal: agents' hooks call this to report an event (`--payload-stdin` / `--payload-argv`). Never breaks a turn. |
| `turnbell run -- <cmd>` | Universal wrapper: run any command and announce done/error on exit. `--announce-stream cursor` for Cursor read-aloud. |
| `turnbell test` | Fire a synthetic event to verify your setup. `--show-payload` / `--webhook`. |
| `turnbell status` | Explain, in plain words, whether turnbell is speaking here and why: scope, this project's state, and any active quiet. |
| `turnbell pause` | Pause the current read-aloud. |
| `turnbell resume` | Resume a paused read-aloud. |
| `turnbell stop` | Stop the current read-aloud. |
| `turnbell mute [on\|off]` | Mute/unmute all turnbell output for the current project (toggles if no arg). |
| `turnbell on` / `turnbell off` | Turn turnbell on or off for the current project (aliases: `unmute` / `mute`). |
| `turnbell quiet [duration\|off]` | Quiet all projects for a while (`turnbell quiet 30m`) or until `turnbell quiet off`. |
| `turnbell doctor` | Check prerequisites (voice/notify/sound tools, detected agents) with exact fix commands. |
| `turnbell --version` | Print the version (`-v`). |

turnbell also honors **quiet hours** (voice suppressed on a schedule; webhooks and
notifications configurable independently).

## Limitations & caveats

Known boundaries, so nothing surprises you:

- **Read-aloud "speakable mode" is a nudge, not a contract.** It works by adding
  an instruction to the agent's memory file (Claude Code / Codex / Gemini only).
  The *model* chooses whether to keep responses speakable and move code to a
  file. turnbell can't enforce it. It opens that file with your command, but
  rendering is your editor's job, and turnbell only auto-cleans temp files kept
  under `~/.config/turnbell/readaloud/` (see [above](#read-aloud-speakable-mode)).

- **`turnbell uninstall` is surgical, not a time machine.** It removes turnbell's *own*
  additions from each shared config file using the file's current contents, so
  edits you made after setup are preserved. Consequences:
  - **Codex `notify` is preserved.** Codex allows a single top-level `notify`
    command, so turnbell's setup temporarily *replaces* any `notify` you already
    had, but it archives your original first and restores it on
    `turnbell uninstall`. (If `config.toml` is deleted between setup and uninstall,
    there's nothing to restore into.)
  - **Config files turnbell *created* are left empty, not deleted.** If turnbell had to
    create a shared file (e.g. an agent's `settings.json` that didn't exist),
    uninstall strips turnbell's entries and leaves an empty `{}` rather than
    guessing the file is safe to remove. Files turnbell owns outright (its slash
    command, the opencode plugin) are deleted.
  - **Retired legacy (v0.1.x) hooks stay retired.** Setup permanently migrates
    away from the old Python integration; uninstall does not resurrect it.
  - **A rare write failure is isolated.** If one adapter's file can't be written
    during uninstall (e.g. permissions), turnbell skips it, reports it, and
    continues; re-run `turnbell uninstall` after fixing the cause.

- **Claude Code done-alerts wait for background work.** turnbell holds the
  `done` announcement while Claude Code reports in-flight delegated work
  (sub-agents, workflows, teammates) so you're not pinged mid-run. You're
  alerted once, at the real end. Requires **Claude Code ≥ 2.1.145**; on older
  versions the alert fires as before.
  - **Background shells hold the alert for up to 2 minutes.** A build or test
    run started in the background would otherwise alert once when Claude hands
    back control and again each time a job finishes. turnbell waits for the
    job instead. The payload does not say how long a shell will run, so age is
    the tell: a shell still running after 2 minutes is treated as long-lived (a
    dev server, a watcher) and stops holding alerts.
  - **A held alert is delayed, never dropped.** If nothing else happens in that
    session, the alert fires when the 2 minutes are up.
  - **Limits.** A background job longer than 2 minutes alerts twice: at the
    2-minute mark and when it finishes. If you send a new prompt inside the
    window and that turn is still running when it closes, the delayed alert
    fires early. `monitor` tasks never hold an alert.

- **Headless Claude Code runs are silent.** `claude -p` and Agent SDK sessions
  never alert: a script or a parent agent reads their result, so nobody is in
  front of them. Interactive and `--bg` sessions alert as usual. turnbell reads
  the `CLAUDE_CODE_ENTRYPOINT` marker Claude Code sets for hooks; when it is
  missing, the alert fires as before.

- **Legacy `allowHttp` configs.** http opt-in is now per webhook target. A config
  written before this change keeps its old global behavior until you re-run
  `turnbell init`, which migrates it to per-target flags.

- **Codex "blocked" needs one-time trust.** Codex requires you to review and
  trust its command hook once (run `codex` and approve it) before the blocked
  alert fires.

- **Linux & Windows are beta**, and **Windows is stop-only** for read-aloud (no
  pause/resume). See [Agent support](#agent-support) and
  [Hotkeys](#hotkeys-control-read-aloud).

## Privacy

turnbell is local-first. Voice (`say`/equivalent), desktop notifications, and
sound all run on your machine with no telemetry and no network. The *only*
outbound traffic is webhooks you explicitly configure, and those carry the
six-field metadata payload above, never your cwd, your code, or the agent's
response. Read-aloud reads the local transcript and speaks it locally; the text
never leaves the machine.

## Development

```bash
npm test            # vitest
npm run coverage    # vitest + v8 coverage (gate: ≥ 80%)
npm run build       # bundle to dist/index.js via tsup
```

## Feedback & contributing

Found a bug, hit a limitation, or have an idea to make turnbell better? Please
raise it. Feedback and contributions are genuinely welcome:

- **GitHub Issues**: bug reports and feature requests:
  [github.com/paurushrai/turnbell/issues](https://github.com/paurushrai/turnbell/issues)
- **Email**: [paurushrai96@gmail.com](mailto:paurushrai96@gmail.com)

Built by **Paurush Rai**. Portfolio, other work and the fastest way to
reach me directly: **[www.paurushrai.in](https://www.paurushrai.in)**.

## License

MIT. See [LICENSE](LICENSE).
