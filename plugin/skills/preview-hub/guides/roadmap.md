# Roadmap: `docs/hub/roadmap.md`

The roadmap is the first thing on a project's page: a route of tiles from the first stage to the goal, with the place where the project is now. In one look the user should see where the project is and what it works towards.

- **Get it from the user's plan**: the README, the design notes, the issues, and what the user says. Never invent a goal. If the project has no roadmap and its goal is not written down anywhere, propose one in a sentence and ask, once.
- **A stage is something the user can see or use**, such as "Water one bed by itself". Not a prompt, a file, a tool or a part of the code. 4 to 7 stages, also for a large project: merge what is long past.
- The goal has at most 60 characters. A title has at most 28, in everyday words. The note after it has at most 160, and shows when the user taps the stage. The stage that is `(now)` always has one: what is going on, and what has to happen before it is done. Say it there when it waits for the user.
- `[x]` is done, `(now)` is where the project is, and the rest comes later. Normally one stage is now; two only when they really run side by side. A stage is done when it works as its title says. Something for the real device that ran only on a computer is not done.
- Update it when a stage is finished, or when its note is no longer true. Most prompts change nothing here. Changing the goal, or adding, dropping or reordering stages, follows what the user decided, not your own idea.

```markdown
# Roadmap

**Goal:** A greenhouse that waters itself

- [x] **Measure the soil**: Three sensors, compared with a hand meter.
- [ ] **Water one bed by itself** (now): The valve works on the bench. You still have to connect the hose.
- [ ] **Water all three beds**
- [ ] **Run a week on its own**
```
