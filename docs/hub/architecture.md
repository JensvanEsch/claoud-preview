# Architecture

<!-- The Architecture tab on the Preview hub. Edit it here. The preview-hub skill checks it and puts it on the hub. -->

Claude sessions in all your projects put what they do and make on one private page. You read that page on your phone or laptop, instead of the chat.

```json
{"type": "flow",
 "nodes": [
   {"id": "rules", "label": "Rules for Claude"},
   {"id": "claude", "label": "Claude at work", "note": "in every project", "more": "Any session in one of your projects, in the cloud or on your computer."},
   {"id": "tools", "label": "Checks and converts"},
   {"id": "store", "label": "Keeps the results"},
   {"id": "page", "label": "Shows the results"},
   {"id": "you", "label": "You"}],
 "links": [
   {"from": "rules", "to": "claude", "label": "what to post"},
   {"from": "claude", "to": "tools", "label": "drawings"},
   {"from": "tools", "to": "store", "label": "checked"},
   {"from": "claude", "to": "store", "label": "tasks, status"},
   {"from": "store", "to": "page", "label": "news"},
   {"from": "page", "to": "you", "label": "phone, laptop"}]}
```

## Rules for Claude

A plugin in all your projects. It tells Claude when to open a task, what is worth showing and how a drawing stays readable.

- **The rules** (`plugin/skills/preview-hub/SKILL.md`): When to post and what stays up to date. Every session reads this, so it is short.
- **The guides** (`plugin/skills/preview-hub/guides`): One for each page of the hub, opened only when that page changes.
- **The reminder** (`plugin/hooks/reminder.txt`): Each session gets it at the start, so you never have to ask.
- **A new version** (`plugin/.claude-plugin/plugin.json`): The source is on GitHub, in claoud-preview. A change reaches your other projects after a pull request is merged into main with a higher version number.

## Checks and converts

Small programs that Claude runs before it posts something. They refuse a drawing that is too full, and they keep passwords out of the copy of your files.

- **Pages from text** (`plugin/skills/preview-hub/scripts/pages.js`): Each project describes its roadmap, architecture and twins in docs/hub. This turns those texts into the pages, so nobody reads the code again.
- **Drawings** (`plugin/skills/preview-hub/scripts/diagram.js`): Claude gives boxes and arrows, and this draws them in one style, to fit the screen.
- **Check and preview** (`plugin/skills/preview-hub/scripts/draw.js`): Counts boxes and words, and makes a picture that Claude looks at first.
- **Copy of a branch** (`plugin/skills/preview-hub/scripts/copy_folder.py`): Packs the files of one branch. Files that may hold a password are listed without their content.
- **3D parts** (`plugin/skills/preview-hub/scripts/mesh2json.py`): Makes an STL part ready to turn around on the page.

## Keeps the results

A private database behind the page. Each kind of information has its own list, so sessions in different projects do not get in each other's way.

- **What goes on**: Projects, tasks and results. The page shows the last three tasks and keeps the rest.
- **What stays**: One roadmap and one architecture per project, and every digital twin.
- **Files**: Pictures, 3D parts and the copies of your branches, at most five per project. There is room for about 950 MB.
- **Two sessions at once**: A change is refused when someone else was first, so nothing is lost without a warning.

## Shows the results

One web page without a server of its own. It listens for news and changes by itself while you look at it.

```json
{"type": "flow",
 "nodes": [
   {"id": "listen", "label": "Listens for news", "more": "The database tells the page about every change. You never have to reload."},
   {"id": "pick", "label": "Picks what to show", "more": "The web address holds the project, the tab and the branch, so Back and a reload work."},
   {"id": "tab", "label": "Fills the chosen tab", "more": "Tasks with the roadmap, Architecture, or Files: code, documents, pictures, PDFs and 3D parts."},
   {"id": "twin", "label": "Opens a digital twin", "more": "Each twin is a private page of its own, that opens inside this one."}],
 "links": [
   {"from": "listen", "to": "pick", "label": "changes"},
   {"from": "pick", "to": "tab", "label": "records"},
   {"from": "pick", "to": "twin", "label": "its address"}]}
```

- **The page** (`hub/index.html`): Everything is in one file.
- **The test** (`dev/check.js`): Opens the page as a phone and as a laptop with invented projects, and presses everything.
