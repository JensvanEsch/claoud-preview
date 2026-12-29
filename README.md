# Preview hub

One private web page that shows what Claude is working on in every project, with the images, plots, schematics, feature output, 3D models and interactive apps it produces. Open it on a phone or laptop: <https://claude.ai/artifact/E9Bwt2efP7Pvt1fRJy4UsW> (works only for the owner's Claude account).

![How it works](docs/how-it-works.svg)

## What is where

| Path | What it is |
|---|---|
| `hub/index.html` | The page. It holds no data: tasks, results and files live in the page's own storage on claude.ai. |
| `plugin/` | The `preview-hub` plugin that every project uses. |
| `.claude-plugin/marketplace.json` | Lets claude.ai install the plugin straight from this repository. |
| `plugin/skills/preview-hub/SKILL.md` | The rules for Claude: when to post, what to post, and the record format. |
| `plugin/skills/preview-hub/scripts/mesh2json.py` | Turns STL and OBJ files into the 3D format the page shows. |
| `plugin/hooks/` | A short reminder at the start of each session, so that posting happens without asking. |
| `dev/check.js` | Opens the page with invented data on three screens and checks it. |
| `dev/sample-app.html` | A small lamp to dim: the sample app that the check runs. |

## Install the skill, once

1. On <https://claude.ai/customize/plugins>, choose **Add > Add marketplace** and enter `JensvanEsch/claoud-preview`.
2. Turn on **Sync automatically** for it, and add its **preview-hub** plugin.
3. Remove an older `preview-hub` that was uploaded as a file, so that sessions don't get the skill twice.

New sessions in every project then have it.

## Update the skill

1. Change the files in `plugin/` and raise `version` in `plugin/.claude-plugin/plugin.json`.
2. Merge the change into `main` through a pull request.

With **Sync automatically** on, your account should then take the new version by itself. A direct push to `main` is not picked up ([reported bug](https://github.com/anthropics/claude-code/issues/93825)). After one, or when an update does not arrive, press **Check for updates** on the marketplace. New sessions start with the new version. A session that was already open may need to be told to load the preview-hub skill again.

## Interactive apps

A result of kind `app` is a live page, such as a simulator. It is a private artifact of its own, and the result holds only its link. The hub runs it in the full-screen viewer with the artifact embed feature, one at a time, and stops it when you leave the slide. While it runs, everything you do inside it stays inside it. To go to another result, use Previous and Next, or swipe the bar above or the caption below. If the app cannot run there, the slide shows a link to it.

## Change the page

1. Edit `hub/index.html`.
2. Check it. This needs Playwright, a folder with the sample files that `dev/check.js` names, and an unpacked `three@0.147.0` package:

   ```bash
   node dev/check.js <sample files> <three package> <output folder>
   ```

   The check uses a stand-in for the embed feature, which exists only on claude.ai. So after a change to how apps run, also open one on the real page.

3. Ask Claude to update the existing Preview hub artifact with the file. Tasks and results stay.

## Limits

- Storage: 1 GB and 5,000 files. The bottom of the page shows how much is used.
- One file: 32 MB, or 2 MB for an SVG. A 3D model: 500,000 triangles.
- The page loads the 100 latest tasks and the 500 latest results.
