# Performance

Measure before and after a change with the same bench, on the same machine: the figures below compare two versions,
they do not promise a speed.

## Gateway

```sh
cd gateway && bun run bench                          # everything, about 10 s
bun run bench --only messages,stream --json out.json
bun run bench --scale 10                             # ten times the data, to see what grows
```

`gateway/bench/gateway.ts` starts the real server on a temporary home filled with 10 bots, 200 conversations,
6,000 messages and 1,200 events, with a fake agent. For each request an app makes: the median and the slowest 5 %,
the size on the wire and the size of the JSON. « Held already » is the same request with the `ETag` of the last
answer. The stream sends 600 pieces of text to three connected apps and checks that each receives all of it.

What the user waits for is mostly the agent: `GET /api/metrics/latency` ([protocol.md](protocol.md)) has the real
times from the message to the first sign and to the first words.

## iPhone app

The demo opens every main screen in turn, leaves it alone for three seconds, then scrolls it down and up at a constant
speed, and reports each frame:

```sh
# Release, as users get it, with the bench compiled in
xcodebuild -scheme Nuo -configuration Release SWIFT_ACTIVE_COMPILATION_CONDITIONS='$(inherited) NUO_BENCH' …
xcrun simctl launch --console-pty <device> <bundle id> -demo -demoLongChat -demoScreen bench -frameBench all
# only some screens, several times
… -frameBench calendar,threads -frameBenchRounds 3
```

One JSON line per screen and phase goes to the output and to `Documents/frame-bench.jsonl`
(`ios/Nuo/Demo/FrameBench.swift`):

- `late`, `hitchMsPerS`: frames that missed their turn, and how late they were for each second. Under 5 ms a second is
  good, over 10 is felt.
- `workP95Ms`: what the main thread did for a frame, for all but the worst 5 %. An iPhone that shows 120 images a second
  leaves it 8.3 ms.
- `longestBlockMs`: how long a tap could have waited. On `open`, the time the screen took to appear.
- `cpuPercent` on `rest`: what the screen costs while nobody touches it. It should be close to nothing.

Rules that come out of it:

- A view that follows the scroll (a selected day, a title) and the list that scrolls are two views, and the list is
  compared (`Equatable`) before it is drawn again.
- Nothing moves on a screen at rest: an endless animation is slow (`minimumInterval`), stops when the app is not in
  front, and moves by opacity, offset or scale, which do not lay out the screen again.
- What moves for hours, in the rows of a list, or beside something else that moves, is handed to Core Animation
  (`LayerStage`: the mascot and the bots). Drawn by the
  app, even at 12 images a second, it wakes it at each frame of the screen; and on a locked Mac the scene stays active.
- What changes with every piece of an answer (`store.messages`, `store.turnPhase`) is read in an `Observing`, not in the
  body of the chat: the body rebuilds its sheets, its toolbar and the environment of every row.
- A list or a dictionary handed to rows is kept until it changes: SwiftUI takes an equal copy for a new value.
- A large drawing repeated in the rows of a list (`HatchPattern`) is one picture tiled, not a `Canvas`: drawn line by line
  as each row came on screen, the stripes were most of the calendar's hitches. The small characters of the bots, tried the
  same way, gained nothing measurable.
- Nothing is added above the reader while a list moves: it lands weeks away. The agenda adds a page of the past once it
  rests (`AgendaPast`), and scrolls the line on top back to where it stood in the same transaction.
- Waiting for another process (Live Activities, calendars, files, the clipboard) happens off the main thread.
- A page that can show a large title carries `clearsLargeTitleReturn()`, put once on the pages of each navigation stack: left
  scrolled at exactly the top margin of the window, iOS 27 never finishes the return to it and the app freezes.
