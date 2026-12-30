# Software architecture: `docs/hub/software.md`

The Software Architecture tab shows how the code is built: its layers, the modules in them, and which module uses which. The Architecture tab explains how the thing works for the user; this one is for finding the way in the code. The page draws the schematic from the text, so there is no diagram to write.

- **A layer** is a `##` heading with one or two sentences on what belongs in it. The top layer is nearest to the user, or starts the rest; the last one is what everything rests on. 2 to 6 layers, 3 to 5 is better.
- **A module** is one item in it: a file, a folder or a clear part of a large file that has one job. The name is what the team calls it, at most 22 characters. Real names and technical words are fine here. At most 6 in a layer and 16 in all, so merge small helpers and leave out tests and build files.
- **`Uses:`** closes the item: the names of the modules it calls, imports, starts or writes to, each with a few words on why. At most 24 in all. Name only direct uses, and point from the user to what is used, also when data comes back.
- **Outside the project**: a library, service or device without a file of its own. Leave out the path, and put these in the last layer. Only what the project really depends on.

**New:** take the uses from the code, not from memory: read the imports, includes and calls, on the branch that holds the newest work. Do not guess a line. A project without code of its own gets no such text.

**Change:** edit the item of the module that was added, removed or connected differently, and read no other code for it.

Look at the picture before it goes to the hub:

```bash
node <skill folder>/scripts/draw.js docs/hub/software.md -o <new folder>/preview.png
```

On a phone the lines to what is outside the project are left out when they do not fit. A tap on a module still tells about them.

````markdown
# Software architecture

A loop reads the sensors and decides. The drivers hide the hardware, so the rules can be tested on a computer.

## Application

Decides what happens and when.

- **Main loop** (`src/main.py`): Runs every 10 minutes. Uses: Water rules (asks what to do), Valve driver (opens it), Sensor driver (reads moisture).

## Rules

Knows about plants, not about hardware.

- **Water rules** (`src/water.py`): Decides from the last two readings whether a bed is dry. Uses: Settings (limits per bed).
- **Settings** (`src/settings.py`): The limits, in one place.

## Drivers

The only code that touches the pins.

- **Sensor driver** (`src/sensor.py`): Turns a voltage into moisture. Uses: GPIO library.
- **Valve driver** (`src/valve.py`): Opens the valve, and closes it after at most 5 minutes. Uses: GPIO library.

## Outside the project

- **GPIO library**: gpiozero, version 2.
````
