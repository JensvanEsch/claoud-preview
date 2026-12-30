---
name: preview-hub
description: "Keep the user's Preview hub up to date: one private web page for all their projects that they watch from phone and laptop instead of reading the chat. It shows what you are working on, diagrams, plots, images, 3D models and interactive apps, each project's roadmap, architecture, software layers and digital twins, and its files. Use it in every session that does real work in a project (code, design, simulation, CAD, data analysis), without being asked. It takes a few lines: you write the status, and a subagent does the rest once, at the end. Also use it when the user says 'show me', 'visualize this', 'put it on the hub', 'update the files on the hub' or 'post the result'. Not for quick questions, or for parts lists, notes and to-dos."
---

# Preview hub

The user reads this page, not the chat, to see what is going on: https://claude.ai/artifact/E9Bwt2efP7Pvt1fRJy4UsW

You write only the status. A fresh subagent does everything else, once per prompt, at the end. So do not read the hub's guides, run its scripts, or make or look at pictures that are only for the hub.

## The status: write it yourself

Use `db_write` with slug `6a6b7fa2-c523-4ef7-a8f5-6e5e90c57ed5` (find it with ToolSearch: `select:mcp__claude-artifacts__db_write,mcp__claude-artifacts__db_get`, or use `ArtifactData`). Always send it in the same step as other work, never as a step of its own.

`set` one record per prompt that asks for work, `tasks/<project>-<yyyymmdd>-<4 random characters>`:

```json
{"project": "greenhouse", "title": "Let the valve close by itself", "state": "working",
 "now": "Timing how long the valve stays open.", "steps": [{"text": "Test it on the bench", "done": false}],
 "sessionUrl": "https://claude.ai/code/session_…", "startedAt": 1798999200000, "updatedAt": 1798999200000}
```

- `project`: the repository name in lower case. The first time in a session, also `db_get` `projects/<project>`. If it is missing, `set` it to `{"name": "Greenhouse"}`.
- `title`: under 60 characters. `steps`: 3 to 6, or none for a small task. Times: `date +%s%3N`.
- `now`: one or two plain sentences for someone who has not seen the chat. No file names or step numbers.

Later, `update` only `now`, `steps`, `state` and `updatedAt`, with the last version as `ifVersion`:
- when the direction changes or a big step is finished, and at least every 30 minutes. Not after every step.
- at the end: `done`, with what works and what does not, or `needs-you`, with the question itself.

An answer or a correction continues the same task. Set a task that no longer waits for the user to `done`.

## The rest: one agent, at the end

Start it when the prompt's work is committed and pushed, and only if there is something worth seeing or files changed. Also when the user asks to see something. Use the Agent tool with `subagent_type: "preview-hub:hub"`, in the background, and a prompt like this, with full paths:

```text
Project folder: /home/user/greenhouse, branch valve-timer
Task: greenhouse-20270104-k3f9
Asked: Let the valve close by itself after five minutes
Outcome: works on the bench, not tried in the greenhouse
To see: the valve closes after 300 s, at most 2 s late; data in /tmp/x/times.csv
Changed: added a timer between the controller and the valve
```

- `To see`: at most three things, with the numbers that matter. Or `nothing`.
- `Changed`: parts or code modules added, removed or connected differently, and what behaves differently. Or `only details`, and then the agent leaves the project's pages alone.

Start a new agent each time. Never send a finished one another message: that reloads all it has read. Leave the project folder alone until it reports, as it may commit in `docs/hub/`. Wait for that before the next agent, or before a pull request.

If that agent type is missing, use a general-purpose agent with `model: "sonnet"`, and begin with: "Read ${CLAUDE_PLUGIN_ROOT}/agents/hub.md and follow it. CLAUDE_PLUGIN_ROOT is ${CLAUDE_PLUGIN_ROOT}."

## Rules

- In the chat, pass on only what the user has to decide, or what failed. A problem with the hub never holds up the work.
- Never put passwords, keys, tokens or other people's personal data on the hub or in the agent's prompt.
- This plugin's source is the user's `claoud-preview` repository. Change it only when asked. It reaches every project through a pull request into `main` with a higher `version` in `plugin/.claude-plugin/plugin.json`.
