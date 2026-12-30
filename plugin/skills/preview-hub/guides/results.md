# Results: what to post, and diagrams

**One result answers one question the user has.** Think of the question first ("What is still missing?", "Does it bend too far?"), put it or its answer in the title, and leave out everything that does not help to answer it. The user looks for a few seconds, often on a phone. What you leave out can go in `caption`, in the details behind a box, or nowhere.

Post one result per task, the one that matters most, and at most three. The newest shows large, so post the most important one last. Look at each picture yourself before you post it. Leave out debug plots, near-duplicates and intermediate files. When a result improves on one you posted earlier in the same task, update that result instead of adding another, and say in the caption what changed.

| The user should see | Kind |
|---|---|
| how parts work together, what is done and what is missing, a process, states | `diagram`, type `flow` |
| who does what after whom, a protocol, a delay | `diagram`, type `sequence` |
| signals over time, pulses, overlaps | `diagram`, type `timing` |
| numbers: a trend, a comparison, a sweep | `image`, a plot |
| what it looks like: a render, a photo, a screen | `image` |
| a circuit, dimensions or geometry | `schematic` |
| a part or assembly | `model` |
| a short table, a result as text, a to-do list | `output` |
| something to try out | `app` |

**`image`**: plots, renders, photos, screenshots. PNG for plots and screenshots, JPEG or WebP for photos. At most 2400 pixels on the long side and preferably under 2 MB. Screenshot a user interface at phone size (390 pixels wide, scale 2) and add a laptop version only when it differs in a way that matters. GIF works for short animations.

Plots use the hub's style, so that they all look alike and stay readable in a small card:

```python
plt.style.use("<skill folder>/scripts/hub.mplstyle")
```

Keep its figure size. One message per plot, with that message as the title: "Ripple stays flat above 2 mm", not "Ripple vs. gap". At most five lines, named at their ends rather than in a legend when there is room, units on the axes, one y axis. No grid of subplots: post the one that matters.

**`schematic`**: only for what a `diagram` cannot draw: a circuit, a mechanism, geometry with dimensions. Write an SVG by hand, under the same limits as a diagram: about nine parts, a few words each, no paragraphs in the picture.
- `viewBox` about 400 wide and at most 500 tall, with `width` and `height` set to the same numbers. Text 16 or larger.
- Dark shapes on white: `#1f2a2e` for lines and text, `#b9f9ec` for what matters, `#d8d4cc` for the rest.
- Style with attributes only. `<style>`, scripts, `<foreignObject>`, animation and embedded images are removed on upload. Use `font-family="Inter, Helvetica, Arial, sans-serif"`.
- Render it to a picture and check it for overlapping text before you upload.

**`model`**: a 3D part or assembly the user can rotate. The hub cannot store STL files directly, so convert them with the script in this skill's folder, then upload the `.json` file it writes:

```bash
python3 <skill folder>/scripts/mesh2json.py bracket.stl motor.stl=#e2836a -o bracket.json
```

It takes STL and OBJ files, one part per file, all in assembled position. `--unit` sets the unit (default `mm`) and `--up y` is for models where Y points up. Export STEP, 3MF or GLB to STL first. The page shows the overall size, so check that the size the script prints makes sense.

**`output`**: what a feature returns when that is text: a small table, a computed result, a before and after, a to-do list with the commands. Keep it to the part that shows the feature works, at most 60 characters wide, columns aligned with spaces. No raw logs. If a picture would say it better, make the picture.

**`app`**: a live page the user can operate on the hub, such as a simulator, a calculator or a control panel. See `apps.md`.

## Diagrams

You give the boxes and arrows as data, and the hub draws them: the same style everywhere, laid out for the screen it is on. Never draw boxes and arrows by hand, and never post a diagram as a picture.

```json
{"type": "flow",
 "states": {"works": "Runs in the greenhouse", "missing": "Not built yet"},
 "groups": [{"id": "box", "label": "Control box"}],
 "nodes": [
   {"id": "sensor", "label": "Soil sensor", "note": "3 beds", "state": "works", "more": "Capacitive, on ADC1 channel 3. Read every 10 minutes."},
   {"id": "decide", "label": "Decides when to water", "in": "box", "state": "works", "more": "should_water() in water.py: below 30 % for two readings."},
   {"id": "valve", "label": "Valve", "state": "missing"}],
 "links": [
   {"from": "sensor", "to": "decide", "label": "moisture"},
   {"from": "decide", "to": "valve", "label": "open for 5 min", "state": "missing"}]}
```

- **`flow`**: `nodes` (`id`, `label`, and if useful `note`, `in`, `state`, `more`), `links` (`from`, `to`, `label`, `state`) and `groups` (`id`, `label`). List the nodes in reading order, starting where the story starts.
- **`sequence`**: `who` (`id`, `label`, `more`), at most 4, and `steps`, at most 9: `{"from", "to", "text"}` for a message, `{"at", "text"}` for something one of them does, `{"wait": "65 s"}` for time that passes. A step may have `state` and `more`.
- **`timing`**: `lanes` (`label`, `parts`), at most 4. A part is `{"w": 2, "on": true, "text": "200 ms"}`, with `w` its width in any unit. Every lane adds up to the same width. Add `"exact": true` when the widths are to scale.

`state` colours a part: `works` mint, `partly` yellow, `missing` dashed, `broken` red. Say in `states` what each one means here. Use them only when status is the point.

How to keep it readable:
- At most 9 boxes, 12 arrows and 3 groups. If you need more, you are answering two questions, or drawing the code instead of the idea. Merge boxes that the user does not need apart.
- A label is what a part does or is, in at most 24 characters and everyday words: "Times the valves", not `valve_ctrl`. No function names, file names, pins, addresses or ports in the picture.
- Those details belong in `more`, at most 300 characters. The user sees them on tapping the box.
- Label the arrows with what goes along them, in one to three words.
- Rules, exceptions and numbers are sentences: put the one that matters in the caption.

Check it and look at it before you post it:

```bash
node <skill folder>/scripts/draw.js diagram.json -o preview.png
```

It refuses what is too full or too long, and draws the phone and the laptop version side by side. Shorten the content until it passes; do not go around it. Then look at the picture and ask whether someone who has not seen the code gets the point in five seconds. Post the JSON itself as the `diagram` field of a result with `kind: "diagram"`. Nothing is uploaded.

## Example

Upload `ripple.png` with `upload_asset` (`files: [{"path": "/abs/ripple.png", "name": "ripple.png"}]`), then:

```json
{"slug": "6a6b7fa2-c523-4ef7-a8f5-6e5e90c57ed5", "ops": [
  {"op": "set", "path": "results/generator-20270104-k3f9-1", "data": {
    "project": "generator", "task": "generator-20270104-k3f9", "kind": "image",
    "title": "Torque ripple against air gap",
    "caption": "Ripple falls from 8% to 3% between 1 and 2 mm, then stays flat.",
    "asset": "<opaque_id>", "createdAt": 1798999200000}},
  {"op": "update", "path": "tasks/generator-20270104-k3f9", "ifVersion": 3, "data": {
    "now": "The sweep is done. Now checking whether 2 mm still gives enough torque.",
    "updatedAt": 1798999200000}}
]}
```
