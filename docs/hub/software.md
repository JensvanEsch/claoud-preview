# Software architecture

<!-- The Software Architecture tab on the Preview hub. Edit it here. The preview-hub skill checks it and puts it on the hub. -->

Rules that Claude follows start small programs, which check and convert what goes on the hub. The web page reads it from claude.ai. Both share one drawing engine.

## Rules for Claude

Texts, not code: they tell each Claude what to do and which program to run.

- **Reminder** (`plugin/hooks/reminder.txt`): A hook adds this text at the start of each session. Uses: Session rules (loads them).
- **Session rules** (`plugin/skills/preview-hub/SKILL.md`): What the working session does: write the status, and start the hub agent at the end. Uses: Hub agent (starts it once per prompt), Database (writes the status).
- **Hub agent** (`plugin/agents/hub.md`): The rules, model and tools of the second Claude, which posts results and updates the pages. Uses: Guides (reads one when needed), Page maker (runs it), Database (writes records), File storage (uploads).
- **Guides** (`plugin/skills/preview-hub/guides`): One text for each kind of page, with its limits and an example. Uses: Preview (says when to run it), Folder copier (says when to run it), Mesh converter (says when to run it).

## Programs

Command-line scripts that run in a session. They only read and write files; the agent does the uploading.

- **Preview** (`plugin/skills/preview-hub/scripts/draw.js`): Checks a diagram and draws it for phone and laptop, in a browser without a window. Uses: Page maker (reads the texts), Drawing engine (checks and draws).
- **Page maker** (`plugin/skills/preview-hub/scripts/pages.js`): Turns the texts in docs/hub into records, and compares them with the hub so nothing newer is lost. Uses: Drawing engine (checks diagrams).
- **Folder copier** (`plugin/skills/preview-hub/scripts/copy_folder.py`): Packs one branch into files for the Files tab, without the content of files that may hold secrets. Python, no libraries.
- **Mesh converter** (`plugin/skills/preview-hub/scripts/mesh2json.py`): Turns STL and OBJ parts into the 3D format of the page. Python, no libraries.

## Web page

One HTML file without a build step. These are the parts of its script.

- **Tabs** (`hub/index.html`): Finds the project and tab in the address, and fills Tasks, Architecture and Software. Uses: Live data (reads records), Drawing engine (draws diagrams).
- **Files tab** (`hub/index.html`): Unpacks a copied branch and shows code, documents, PDFs and 3D parts. Uses: Live data (finds the copy), File storage (loads packs), Libraries (shows each file type).
- **Result viewer** (`hub/index.html`): Shows one result full screen: zoom, turn a 3D model, or run an app. Uses: Live data (reads results), Drawing engine (draws diagrams), File storage (loads pictures), Libraries (3D).
- **Live data** (`hub/index.html`): Listens to each collection, keeps the newest records in memory and redraws the page after a change. Uses: Database (listens).

## Shared core

The only code that both the programs and the page run, so a preview looks the same as the hub.

- **Drawing engine** (`plugin/skills/preview-hub/scripts/diagram.js`): Checks and draws every kind of diagram, as SVG that fits the screen. Uses: Libraries (elkjs places the boxes).

## Outside the project

What it builds on. There is no server of its own.

- **Database**: The private records behind the page, on claude.ai. A collection for each kind, such as tasks, results and software.
- **File storage**: The assets of the page on claude.ai: pictures, 3D parts and packed branches.
- **Libraries**: elkjs, three.js, marked, DOMPurify, highlight.js and PDF.js, each at a fixed version and loaded only when needed.
