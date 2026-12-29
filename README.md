# Preview hub

One private web page that shows what Claude is working on in every project, with the images, plots, schematics, feature output and 3D models it produces. Open it on a phone or laptop: <https://claude.ai/artifact/E9Bwt2efP7Pvt1fRJy4UsW> (works only for the owner's Claude account).

![How it works](docs/how-it-works.svg)

## What is where

| Path | What it is |
|---|---|
| `hub/index.html` | The page. It holds no data: tasks, results and files live in the page's own storage on claude.ai. |
| `plugin/` | The `preview-hub` plugin that every project uses. |
| `plugin/skills/preview-hub/SKILL.md` | The rules for Claude: when to post, what to post, and the record format. |
| `plugin/skills/preview-hub/scripts/mesh2json.py` | Turns STL and OBJ files into the 3D format the page shows. |
| `plugin/hooks/` | A short reminder at the start of each session, so that posting happens without asking. |
| `dev/check.js` | Opens the page with invented data on three screen sizes and checks it. |

## Install the skill

In a cloud session on this repository, ask Claude to send you `plugin/` as `preview-hub.plugin`, then press **Save plugin** on the file's card. In a session on your own computer, Claude can save it to your account directly. New sessions in every project then have it. A cloud session that is already open picked it up by itself within minutes, but without the start-of-session reminder, so tell it once to use the preview-hub skill from now on. After changing the skill, raise `version` in `plugin/.claude-plugin/plugin.json` and save it again.

## Change the page

1. Edit `hub/index.html`.
2. Check it. This needs Playwright, a folder with the sample files that `dev/check.js` names, and an unpacked `three@0.147.0` package:

   ```bash
   node dev/check.js <sample files> <three package> <output folder>
   ```

3. Ask Claude to update the existing Preview hub artifact with the file. Tasks and results stay.

## Limits

- Storage: 1 GB and 5,000 files. The bottom of the page shows how much is used.
- One file: 32 MB, or 2 MB for an SVG. A 3D model: 500,000 triangles.
- The page loads the 100 latest tasks and the 500 latest results.
