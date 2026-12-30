# Preview hub

One private web page that shows what Claude is working on in every project, with the diagrams, plots, images, feature output, 3D models and interactive apps it produces. It shows the last 3 prompts, plus whatever is running or waits for you; a button brings back the older ones. At the top, a roadmap shows where each project is and what it works towards, and every digital twin has a button. Every project also has an Architecture tab, which explains how it works from the whole down to its parts, a Software Architecture tab, which shows the layers and modules of its code, and a Files view, to browse each branch and read every file. Open it on a phone or laptop: <https://claude.ai/artifact/E9Bwt2efP7Pvt1fRJy4UsW> (works only for the owner's Claude account).

![How it works](docs/how-it-works.svg)

## What is where

| Path | What it is |
|---|---|
| `hub/index.html` | The page. It holds no data: tasks, results and files live in the page's own storage on claude.ai. |
| `plugin/` | The `preview-hub` plugin that every project uses. |
| `.claude-plugin/marketplace.json` | Lets claude.ai install the plugin straight from this repository. |
| `plugin/skills/preview-hub/SKILL.md` | What a working session does: write the status, and start the hub agent at the end. Every session loads it, so keep it short. |
| `plugin/agents/hub.md` | That agent: what to post, what to keep up to date, and the record format. Its first lines set its model and the only tools it gets. |
| `plugin/skills/preview-hub/guides/` | How to make each kind of page. The agent opens one only when it needs it. |
| `plugin/skills/preview-hub/scripts/diagram.js` | Draws the diagrams. The page and the check below share this one file. |
| `plugin/skills/preview-hub/scripts/draw.js` | Checks a diagram, an architecture or the software layers, and previews it for phone and laptop before Claude posts it. |
| `plugin/skills/preview-hub/scripts/pages.js` | Turns the texts in a project's `docs/hub/` into its pages on the hub. |
| `docs/hub/` | Those texts for this project itself. |
| `plugin/skills/preview-hub/scripts/hub.mplstyle` | The look of plots: the hub's colours, and large text. |
| `plugin/skills/preview-hub/scripts/mesh2json.py` | Turns STL and OBJ files into the 3D format the page shows. |
| `plugin/skills/preview-hub/scripts/copy_folder.py` | Makes the copies of a project's branches that the Files view shows. |
| `plugin/hooks/` | A short reminder at the start of each session, so that posting happens without asking. |
| `dev/check.js` | Opens the page with invented data on three screens and checks it. |
| `dev/check-pages.js` | Checks `pages.js` alone, in a few seconds. `check.js` runs it too. |
| `dev/sample-app.html` | A small lamp to dim: the sample app that the check runs. |

## An agent of its own

The session that does your work only writes the status itself: a few short records, sent together with other work. Everything else would fill up its memory. So at the end of a prompt it starts a second Claude in the background, the hub agent, and tells it in a few lines what is worth seeing and what changed. The agent reads the rules, makes the pictures and diagrams, writes the texts in `docs/hub/` and refreshes the files. The session only gets one or two lines back.

To keep it cheap:

- **One agent per prompt, and a fresh one each time.** An agent that is woken again after more than five minutes has to load everything it read before.
- **A cheaper model.** The agent runs on Sonnet, whatever the session runs on.
- **Few tools.** It only gets the tools for files, commands and the hub. That makes it start with about 9,000 tokens instead of 60,000. If the artifacts connector ever gets another name than `claude-artifacts`, change it in the `tools` line of `plugin/agents/hub.md` too.

## Install the skill, once

1. On <https://claude.ai/customize/plugins>, choose **Add > Add marketplace** and enter `JensvanEsch/claoud-preview`.
2. Turn on **Sync automatically** for it, and add its **preview-hub** plugin.
3. Remove an older `preview-hub` that was uploaded as a file, so that sessions don't get the skill twice.

New sessions in every project then have it.

## Update the skill

1. Change the files in `plugin/` and raise `version` in `plugin/.claude-plugin/plugin.json`.
2. Merge the change into `main` through a pull request.

With **Sync automatically** on, your account should then take the new version by itself. A direct push to `main` is not picked up ([reported bug](https://github.com/anthropics/claude-code/issues/93825)). After one, or when an update does not arrive, press **Check for updates** on the marketplace. New sessions start with the new version. A session that was already open may need to be told to load the preview-hub skill again.

## Files of a project

The Files view shows copies of the project folder in the page's own storage, one per branch. With more than one, a menu switches between them. It opens on the branch that changed last, and the file you have open stays open when you switch. A page on claude.ai cannot reach GitHub or your computer, so Claude refreshes the copies of its own branch and of main when it finishes work in a project, or when you ask. The top of the view says how old the copy is, and links to GitHub for anything newer.

- **What is in it:** everything on disk that git does not ignore, also when it is not committed yet. A branch that is not checked out is copied as it was last fetched.
- **What is not:** the content of files that may hold a password or key, and of files over 20 MB. They are listed, with the reason. The script recognises secrets by file name and by common key formats, so it can miss one.
- **What it can show:** text and code, Markdown, pictures, PDF, STL, video and sound. Other files are listed only.
- **Which branches:** at most five per project. The copy of a branch goes away when main contains it, and the oldest copy makes room for a new one. Main always stays, and so does a copy with work that was not committed. This removes the copy only, never the branch.
- **Storage:** a refresh uploads only the packs of files that changed and removes the old ones. A copy holds at most 200 MB.

## Who can see it

Only you. The page is a private artifact, so claude.ai serves it, its records and its files only to your account. No server of your own is needed. Two things to know:

- Pressing **Share** on the page would let others see your tasks and results. The records of the Files view are closed to everyone but the owner by a rule of their own (`folders`, read by `owner`). Someone you make an **Editor** could still get around that, so share the page as a viewer at most.
- This repository is public, because it holds only the page and the skill. Never commit project files or data from the hub here.

## Diagrams

Claude posts a diagram as data: boxes, arrows and a few words. The page draws it, so every project's diagrams look the same and fit the screen they are on. There are three types: `flow` (how parts work together), `sequence` (who does what after whom) and `timing` (signals over time). Tap a part in the full-screen view for its details.

To keep them readable, `draw.js` refuses more than 9 boxes, labels over 24 characters and code names. The limits are at the top of `diagram.js`, the colours too.

## Interactive apps

A result of kind `app` is a live page, such as a simulator. It is a private artifact of its own, and the result holds only its link. The hub runs it in the full-screen viewer with the artifact embed feature, one at a time, and stops it when you leave the slide. While it runs, everything you do inside it stays inside it. To go to another result, use Previous and Next, or swipe the bar above or the caption below. If the app cannot run there, the slide shows a link to it.

## The texts behind the pages

What stays on a project's page is written down in the project itself:

| Text in the project | On the hub |
|---|---|
| `docs/hub/roadmap.md` | The roadmap at the top |
| `docs/hub/architecture.md` | The Architecture tab |
| `docs/hub/software.md` | The Software Architecture tab |
| `docs/hub/twins.md` | The buttons of the digital twins, and how to update each twin |

Claude changes the text, and `pages.js` checks it and makes the page. So a session does not have to read the code again to update a page. You can also change a text yourself; it reaches the hub the next time Claude updates it. In the Files view the diagrams in these texts are drawn, and on GitHub you see their data. A project from before these texts existed gets them from the hub, the next time Claude works in it.

If two branches change the same page, the hub shows the one that was put there last. `pages.js` refuses to replace something that a branch never had, until it has been merged.

Tasks, results and copies of files have no text: a script or the session makes them.

## Roadmap

At the top of a project's Tasks page: the stages of the project, where it is now, and its goal. Tap a stage to read more about it. On All projects, each project has a short strip that opens its roadmap. Claude takes it from the project's own plan and updates it when a stage is finished; to change the goal or the stages, tell Claude.

## Architecture

Each project has an Architecture tab that explains how it works, from the outside in. On top is one diagram of the whole system. Below it, every part has its own section: what it does, a diagram of what happens inside, and then the details, with links to the files. Tap a box in the top diagram to go to its section. Claude draws it from the code and the design documents, and updates it when parts are added, removed or connected differently. It has the same limits as other diagrams.

## Software architecture

Next to it, the Software Architecture tab shows how the code is built. One schematic has a band for each layer, from what starts things at the top to what everything rests on at the bottom. In it stand the modules, and an arrow points from each module to what it uses. Tap a module to see only its own lines, what uses it and why, and a link to its file. Below the schematic every layer is written out.

Claude takes it from the imports and calls in the code, and updates it when a module is added, removed or connected differently. It holds at most 6 layers, 16 modules and 24 arrows. Lighter boxes are libraries and services outside the project. On a phone their arrows are left out when they do not fit; a tap still names them. The tab is called Software there, so that all tabs fit in one row.

## Digital twins

An app that behaves like the real thing, such as a simulator of a device, also gets a button at the top of every view: next to Tasks, Architecture and Files in its project, and on All projects. It does not depend on tasks, so it stays when a task gets old, and it always opens the newest version. The bar above an open twin says when it was last updated. To remove a button, ask Claude.

## Change the page

1. Edit `hub/index.html`, or `diagram.js` for the diagrams. The colours are those of the mosaic template editor, at the top of the styles.
2. Check it. This needs Playwright, a folder with the sample files that `dev/check.js` names, and a `node_modules` folder with the libraries it names:

   ```bash
   node dev/check.js <sample files> <node_modules folder> <output folder>
   ```

   Put `ONLY=phone,diagrams` in front to check one screen and one part.

   The check uses a stand-in for the embed feature, which exists only on claude.ai. So after a change to how apps run, also open one on the real page.

3. Ask Claude to update the existing Preview hub artifact with `index.html` and `diagram.js`, next to each other. Tasks and results stay.

## Limits

- Storage: 1 GB and 5,000 files. The bottom of the page shows how much is used.
- One file: 32 MB, or 2 MB for an SVG. A 3D model: 500,000 triangles.
- The page loads the 100 latest tasks and the 500 latest results.
