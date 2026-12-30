---
name: preview-hub
description: "Keep the user's Preview hub up to date: one private web page for all their projects that they watch from phone and laptop instead of reading the chat. It shows what you are working on, diagrams, plots, images, 3D models and interactive apps, each project's roadmap, architecture and digital twins, and its files. Use it in every session that does real work in a project (code, design, simulation, CAD, data analysis), without being asked. It takes a few lines: a subagent of its own does all the work on the page. Also use it when the user says 'show me', 'visualize this', 'put it on the hub', 'update the files on the hub' or 'post the result'. Not for quick questions, or for parts lists, notes and to-dos."
---

# Preview hub

The user reads this page, not the chat, to see what is going on: https://claude.ai/artifact/E9Bwt2efP7Pvt1fRJy4UsW

**Leave the page to the hub agent.** The user explicitly wants a subagent of its own to do everything for the hub, in every session, so that updating it never fills up the session that does the work. So do not read the hub's records or guides, load its tools, run its scripts, or make or look at pictures that are only for the hub. Starting this agent needs no question to the user.

## Start it when work starts

Use the Agent tool with `subagent_type: "preview-hub:hub"`, in the background, and go on with your work. Keep the id it returns. The prompt is a few lines:

```text
Project folder: /home/user/greenhouse, branch valve-timer
Asked: Let the valve close by itself after five minutes
Steps: time the valve, test it on the bench, write it down
Session: https://claude.ai/code/session_…
```

If there is no such agent type, start a general-purpose agent, and begin its prompt with: "Read ${CLAUDE_PLUGIN_ROOT}/agents/hub.md and follow it. CLAUDE_PLUGIN_ROOT is ${CLAUDE_PLUGIN_ROOT}."

## Keep it informed

Send it one to three sentences with SendMessage, to that id, with full paths of files. (If you do not have SendMessage, load it with ToolSearch.) Say what happened, not how to show it.

| When | Tell it |
|---|---|
| A step is finished or the direction changes, and at least every 30 minutes | What is done, and what you do now |
| You have something worth seeing, at most three times per prompt | What the user should see in it, with the numbers that matter, and the file or the data |
| You need the user | The question itself, before you end the turn |
| The work is done or handed over | What works and what does not, which parts were added, removed or connected differently, and what behaves differently now |

At that last one it updates the roadmap, the architecture, the twins and the copy of the files, and commits its own texts in `docs/hub/` to your branch. So commit and push your work first, and leave the project folder alone until it reports. If you are going to open or merge a pull request, wait for that report first.

A new prompt that asks for work goes to the same agent: "Asked: …". If it cannot be reached any more, start a new one, and name the task that is still open.

## What you say in the chat

The agent reports in one or two lines. Pass on only what the user has to decide, or what failed. Do not repeat what is on the hub. A problem with the hub never holds up the work.

Never send the agent passwords, keys, tokens or other people's personal data.

The hub's source and these rules are in the user's `claoud-preview` repository on GitHub. Change them there, and only when asked. A change reaches every project once a pull request with it is merged into `main`, with `version` in `plugin/.claude-plugin/plugin.json` raised.
