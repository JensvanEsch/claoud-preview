# Architecture: `docs/hub/architecture.md`

The Architecture tab tells how the thing works, from the outside in. On top the whole system in one diagram, below it one section per part, each a step deeper. Someone who stops reading halfway has understood the whole, only with less detail.

1. **The whole**: one or two sentences on what it does for the user, and a `flow` diagram of at most 9 boxes. 6 or 7 is better. A box is a part with a job, not a file or a library.
2. **The parts**: a `##` heading for each, in the order of the boxes. The heading is the label of the box, so that a tap on the box goes there; for another heading, write `## Another heading (box <id>)`. The text says what the part does and why it is there, in everyday words. A diagram shows what happens inside it: `flow`, `sequence` or `timing`, whichever explains it best. Leave the diagram out when a few details say it better.
3. **The details**: a list below the part. This is the deepest level, so real names, numbers and limits belong here, with the file where it is. The user can open that file.

A box without a section is something outside the project, such as a person or a bought device. Give it a `more`. Use `state` only when it matters what is built and what is not, and say in `states` what each one means. `results.md` explains the diagrams.

**New:** draw what the code and the design documents show now. Read them first, on the branch that holds the newest work, and do not guess. If there is nothing to draw, such as a project with only notes, leave it out.

**Change:** the text is all you need. Edit the part that your work changed, and read no other code for it. Do this when parts were added, removed or connected differently, not for every change inside one.

Look at every picture this makes before it goes to the hub:

```bash
node <skill folder>/scripts/draw.js docs/hub/architecture.md -o <new folder>/preview.png
```

````markdown
# Architecture

Sensors in the soil decide when a bed gets water, day and night.

```json
{"type": "flow",
 "nodes": [
   {"id": "sensors", "label": "Soil sensors", "more": "Three, one per bed."},
   {"id": "decide", "label": "Decides when to water"},
   {"id": "valve", "label": "Opens the valve"}],
 "links": [
   {"from": "sensors", "to": "decide", "label": "moisture"},
   {"from": "decide", "to": "valve", "label": "5 minutes"}]}
```

## Decides when to water

It waits until a bed is really dry, so that one wrong reading never opens the valve.

```json
{"type": "flow",
 "nodes": [
   {"id": "read", "label": "Reads every 10 minutes"},
   {"id": "twice", "label": "Dry twice in a row?", "more": "Below 30 % counts as dry."},
   {"id": "ask", "label": "Asks for water"}],
 "links": [
   {"from": "read", "to": "twice", "label": "moisture"},
   {"from": "twice", "to": "ask", "label": "yes"}]}
```

- **The rule** (`src/water.py`): should_water() needs two readings below 30 %.

## Opens the valve

A 12 V valve that closes by itself when the power fails.

- **Switching** (`src/valve.py`): GPIO 18, through a transistor.
````
