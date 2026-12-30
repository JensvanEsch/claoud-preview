# Interactive apps and digital twins

Make one when using the thing tells more than a picture of it: trying a control panel, changing a parameter and seeing the effect. Otherwise post an image. The hub shows a card with "Open", and runs the app in its full-screen viewer.

**One app, one artifact.**
- First look whether the app already exists: query `results` for this `project` and `kind: "app"`. Its `artifact` field is the link.
- New app: publish it once as an artifact of its own, with a title and an icon, then post the result with the returned link. A new artifact is private. Leave it that way, and never put the page into the hub or into an asset.
- Later version, in this session or another: republish that same artifact, with its `slug` and the current version as `base_version`. Never create a second one. Within the same task, update `caption` in the existing result to say what changed. In a new task, post a new result there with the same link.
- Keep the app's source in the project's repository, so that another session can change it.

**What the page must do.**
- Be self-contained: one HTML file with its styles, scripts, data and images inside it. No calls to other hosts at all, so no CDN libraries, web fonts, APIs, brokers or devices. Simulate those inside the page, and say in the caption that it is simulated.
- Work at 390 pixels wide without sideways scrolling, and also at 1200. Fill the window it gets (`html, body {height: 100%}`), which on the hub can be as low as 480 pixels. If it needs more height, let it scroll down.
- Work by touch as well as by mouse: buttons at least 44 pixels, nothing that depends on hovering. Use pointer events, with `touch-action: none` on whatever is dragged.
- Read well in a dark theme: the viewer is dark and asks the app for its dark theme, as `data-theme="dark"` on the root element.
- Start in a usable state. The app stops when the user leaves its slide and starts afresh when they return, so save anything worth keeping in `localStorage`, inside `try`/`catch`.
- Do without the camera, microphone, location, clipboard reading, downloads, `alert`, `confirm` and `prompt`. They don't work there.

Use it yourself in a browser at 390 by 600 and 1200 by 600 before you post it: press every control, and check that there are no script errors and no requests to other hosts.

```json
{"op": "set", "path": "results/greenhouse-20270104-p2c7-1", "data": {
  "project": "greenhouse", "task": "greenhouse-20270104-p2c7", "kind": "app",
  "title": "Climate panel simulator",
  "caption": "Turn the fan and the lamps on and watch the temperature follow. The sensors are simulated.",
  "artifact": "https://claude.ai/artifact/<id>", "createdAt": 1798999200000}}
```

## Digital twins

A digital twin is an app that behaves like the real thing: a simulator of a device, a robot that moves as the real one does, a control panel that runs the real logic. A calculator, a demo or a sample is not a twin. The user wants every twin within reach at all times, so the hub gives each one a button at the top of every view, next to Tasks, Architecture and Files, whatever happens to the tasks.

They are written down in `docs/hub/twins.md` in the project. What stands under a twin's `###` heading does not go to the hub. It is for the next session: where the source is, and how to build, test and publish it, so that nobody has to find out again.

- Before you make a twin, look in that text. If it is there, republish that artifact instead of making a second one.
- A twin that lags behind misleads. When your work changes how the real thing behaves, change the twin too, republish it, and set `Last changed` (`date -u '+%F %H:%M UTC'`) and, if needed, the text. If you cannot do that now, say in the text what the twin does not show yet.
- `Id` is a short name that never changes. The text is one or two sentences, at most 240 characters: what to try, and what is simulated. The title has at most 40.
- Take a twin out only when the user asks. Its record on the hub then has to be deleted too.

```markdown
# Digital twins

## Greenhouse simulator

Turn the fan and the lamps on and watch the temperature follow. The sensors are simulated.

- Id: simulator
- Link: <https://claude.ai/artifact/AbCdEfGh>
- Last changed: 2027-01-04 18:00 UTC

### How to update it

The source is `sim/`. `make -C sim` builds `sim/dist/index.html`, `make -C sim test` checks it. Publish that file.
```
