# Santé and workouts

The bots answer questions about your shape (activity, heart, sleep, sessions, weight) by asking your iPhone at
the moment of the question, and they put structured training sessions on your Apple Watch. Both are device tools
(`docs/protocol.md`, « Device tools »): HealthKit and WorkoutKit run inside the iPhone app, the gateway only carries
the call and the answer.

```
 bot ──nuo MCP──▶ gateway POST /api/device/tools/health_* ──socket or silent push──▶ iPhone (HealthKit)
                                                                                  └──▶ answer ──▶ bot's turn only
 bot ──nuo MCP──▶ gateway POST /api/device/tools/workout_schedule ──▶ iPhone (WorkoutKit) ──▶ Fitness ──▶ Apple Watch
```

Nothing is stored. The gateway keeps, per device, only the list of tool names that device allows
(`device.capabilities.<deviceId>` in `meta`) — never a figure, a sample or a session. A health answer exists in the
turn that asked for it and in that conversation's transcript, like a weather answer.

One read happens without a bot: the recap of the Muscu screen shows the Apple Watch strength workout that matches the
session (duration, heart rate, active energy), read from Santé on the iPhone with the system's Santé consent. It is
shown on that screen only and never sent to the gateway; « Accès des bots » does not cover it, since no bot asks. The
same goes for a WOD of that screen (AMRAP, EMOM, Tabata, For Time), read as the HIIT or functional workout it overlaps.

The WOD tab can also put the WOD's intervals on the watch itself, as a HIIT custom workout scheduled at once, when its
« Guider le rythme sur l'Apple Watch » switch is on. It asks the Séances consent if it was never given, and the plan
leaves the watch's list once the run is closed. WorkoutKit cannot start it from the iPhone: the user starts it in the
watch's Workout app.

The iPhone only. A Mac holds no Santé data and pairs with no watch, so `DeviceToolGroup.available` drops `.health` and
`.workouts` on macOS, the Mac never declares them, and the gateway's iPhone-first tiering never falls back to a Mac for
them. HealthKit samples are encrypted while the iPhone is locked: a request that lands on a locked iPhone answers
`Santé est verrouillé…`, which the bot passes on as it stands.

## Permissions

Three separate consents, all the user's:

| | Where | What it covers |
|---|---|---|
| Santé | the system sheet, per data type | Which of the types below Nuo may read. Nuo asks for read only — it declares no right to write to Santé. |
| Séances | the WorkoutKit sheet | Putting a session in Fitness, which syncs it to the watch. |
| Accès des bots | Nuo › Réglages › Accès des bots | Whether the bots may use each family at all, on top of the system's answer. |

Réglages › Accès des bots has a « Santé » and a « Séances » switch, each with the button that asks the system the
first time, and afterwards a link to Santé for changing data type by data type. The app declares the tools only while
the switch is on *and* the consent was given (`DeviceToolsCenter.isAuthorized`), so a bot is told to go and enable it
rather than getting an empty answer.

Santé never says what the user granted, only whether the question has been put
(`statusForAuthorizationRequest(toShare:read:)` → `.unnecessary`). So a refused type and a type with nothing recorded
read the same from the app's side: the figure is simply absent from the answer, and a missing day is never a zero.

Entitlement `com.apple.developer.healthkit`, usage key `NSHealthShareUsageDescription` (iPhone target only).
WorkoutKit needs no entitlement, no account and no key of its own.

## What the bots read

Read-only, declared once in `AppleHealthTools.readTypes`: steps, walking/running and cycling distance, active and
resting energy, exercise and stand minutes, flights climbed; heart rate with its daily minimum and maximum, resting
heart rate, HRV (SDNN), walking heart rate average, respiratory rate, VO2max; sleep analysis; workouts; body mass,
height, body fat, lean mass. `AppleHealthTools.detailReadTypes` adds what only `health_workout` reads: the workout
route (its altitudes and times only, never the coordinates), running speed, power, stride length, vertical
oscillation and ground contact time, cycling power, cadence and speed, swimming distance and strokes, heart rate
recovery, and workout effort (rated and estimated). They came after the first set, so a user who had allowed Santé is
offered them once from Réglages › Accès des bots; the other tools are registered on the first set alone and keep
working meanwhile, and `health_workout` says what is missing.

`health_workout` reads every series of the workout's time span unrolled (`HKQuantitySeriesSampleQueryDescriptor`),
keeping the workout's own source, or else the fullest one, so the iPhone's steps never add to the watch's. Santé has
no API for the steps of a WorkoutKit custom workout once done, so the steps come from `HKWorkout.workoutPlan`: laid on
the watch's segment events when there is one per step, otherwise walked on the moving clock from each step's time or
distance goal, which stops at an open step that is not the last one; the answer says which. `WorkoutDetailReport`
does the shaping and is tested like the rest.

| Tool | |
|---|---|
| `health_summary` | The one-call overview: today's rings, the averages of the last days, last night, resting heart rate and HRV, the measurements, the latest sessions. |
| `health_activity` | Day by day: steps, distance, energy, exercise and stand minutes, flights, plus totals and averages. |
| `health_heart` | Day by day: resting bpm, HRV in ms, walking average, the day's low and high, breaths per minute, and the latest VO2max. |
| `health_sleep` | Night by night: when sleep started and ended, time asleep, deep / REM / core phases, minutes awake. |
| `health_workouts` | Sessions: type, start, duration, distance, average pace, energy, average and maximum heart rate, elevation, and the app that recorded it. Filter by `type`, English or French. |
| `health_workout` | One session in full (by `id`, or the latest, of `type` if given): moving time and pauses, splits (`split_km`), the steps of the plan the watch guided with each repetition, the watch's segments, laps and markers, the peak heart rate and where it fell, time per zone (`zones` or `max_bpm`, else 10 bpm bands), a timeline in equal slices (`timeline_rows`), cadence, power, stride, vertical oscillation, ground contact, altitude, effort, one-minute recovery, Health's totals and the workout's metadata. |
| `health_body` | Every weighing of the period, day by day (weight, body fat, lean mass); the figures as of the end of the period (weight, height, BMI, body fat, lean mass, VO2max, each dated); the first weighing of the period and the change since it. |
| `health_trends` | Calendar years side by side, up to six, optionally month by month: weight and body composition, daily activity, heart, sleep and workouts per type, each period with the days, nights, weighings and sessions it rests on. |

Every tool but `health_trends` takes `days` (`nights` for sleep) or an explicit `start`/`end`, as whole local days,
400 days at most; a longer period keeps its last 400 days and the answer says `shortened`. `health_body` reads each
measurement as of the end of the period, so a period in the past gives the weight of its own end; height falls back to
the latest one, since it is often entered once.

`health_trends` reads periods of years instead: `years` (1 to 6, the current year and those before) or `start`/`end`,
cut at each 1 January, `by: "month"` for the months inside each year, and `sections` to read only some parts. Each
year is read on its own, all of them at once, since the gateway waits 30 s for a device; its sleep and workouts are
read without the caps `health_sleep` and `health_workouts` put on theirs. A period that does not cover its whole year
or month says `partial`, a month carries only averages and their counts (six years of full months would run past
50 KB), and every figure comes with what it rests on (`daysWithData`, `nights`, `weighings`,
`count`), so a bot compares averages rather than totals of uneven periods. `HealthTrends` does this shaping and is
tested like the rest.
Figures reach the bot rounded the way one reads them: kilometres to two decimals, a pace as `4:38/km`, a duration as
`1 h 12`.

A night runs noon to noon, so what you sleep before midday counts for that morning, and the night carries the
date of the morning you woke up. Santé files one sample per stage *and per source*, so a night arrives as dozens of
overlapping pieces; `HealthSleep.nights` merges them before counting anything, which is why two sources recording the
same deep sleep do not double it. A source that only says « asleep », with no phases, still gives a total.

`HealthReport`, `HealthSleep` and `HealthRange` hold this shaping and carry no HealthKit import, so they are tested on
their own in `NuoMacTests` (`HealthReportTests`); `AppleHealthTools` is the HealthKit layer around them.

## Trends explained

`health_insights` answers « why is my HRV low », « am I recovering », « what affects my sleep »: it compares the
user's resting heart rate, HRV and sleep (and bedtime, as context) with their own usual, and lays the day before next
to them. It is no device tool of its own: the gateway calls `health_heart`, `health_workouts` and `health_sleep` on the
iPhone (60 days by default, 35 to 180; sleep in parts of 31 days, since `health_sleep` reads at most 2,000 pieces),
reads the busy times of the calendar mirror (never the titles), and compares in `gateway/src/health/insights.ts`.

- **The usual** is the median of the 28 days before the latest figure, and its spread the median absolute deviation
  (as a standard deviation), never under the day-to-day noise (1.5 bpm, 3 ms or 7 % of the HRV, 25 minutes). It needs
  10 figures in those four weeks. Each figure gets its latest value, its last 7 days and how many days in a row it
  has been worse.
- **Notable** is a fresh figure (today or yesterday) at least 1.5 spreads on the worse side, three worse days in a
  row (1 spread), or a week whose average is a spread worse. Each one lists what the day before held.
- **The day before** a morning: a session that ended after 20:00, a long or hard one (75 minutes, or more energy than
  three quarters of the user's sessions and at least 400 kcal), a busy calendar day (more than 4 hours, or the user's
  top quarter), an event that ended after 21:00, a bedtime 45 minutes later than usual, a night an hour shorter. A
  night is dated by its morning, as in `health_sleep`, so a night's own length never explains the night.
- **Patterns** compare, over the whole period, the mornings after such a day with the other mornings: kept when there
  are at least 3 and 5 of them, the difference is worth naming (1 bpm, 3 ms, 15 minutes) and at least 0.4 spread
  (« clear » from 0.8 spread and 5 mornings). An association in the user's own data, which the bot says as such.
- **Experiments** are small changes built on the strongest patterns, those that came before this morning first:
  a bedtime, a session before 19:00, 48 hours between two hard sessions, a walk after a busy day, fewer late evenings.
  With `since`, the experiment's days are compared with the four weeks before it (« too early » under 4 days).

Nothing of it is stored: the gateway keeps the answer in memory for 10 minutes, so the morning check and the bot's
call that follows read the iPhone once.

### Every morning

The bot's « Tendances santé chaque matin » switch (bot settings, Initiative) gives it a « Tendances santé » task. Every
half hour from 7:00 to 11:30, and as soon as Nuo comes to the iPhone's screen in the morning, the gateway reads
`health_insights` itself, without the bot. Santé cannot be read while the iPhone is locked, so most tries fail
quietly until one lands while it is in hand; the check also waits for last night to reach the iPhone, until the last
try. Once a read succeeded the morning is done. The bot is woken only when a figure moved: it says what moved, what may
explain it and one experiment to try, with a card. When the user accepts, it saves the experiment in its memory and
schedules a check on its last day with `since`. A quiet morning costs one read and no turn
([protocol](protocol.md#health-trends)).

## Sessions on the Apple Watch

`workout_schedule` takes a session as a bot composes it and hands it to `WorkoutScheduler.shared.schedule`. It lands
in the iPhone's Fitness app and, from there, in the watch's own Exercice app, where the watch guides each step, holds
the pace alerts and records the result in Santé. Nuo's watch app has no part in it: the session runs in Apple's own
workout app, with its screens, its haptics and its metrics.

A session is an optional `warmup`, a list of `blocks`, and an optional `cooldown`. A block has `repeat` and the steps
of one repetition — the effort, then the recovery — which is how Fitness and the watch show intervals natively. A step
ends on a distance (`km` or `distance` in metres), a time (`minutes` or `duration` in seconds) or `open` (until the
wrist is tapped), and may carry a pace (`pace`, or `pace_fast`/`pace_slow` for a range) or a heart rate target
(`heart_rate_zone` 1–5, `heart_rate_min`/`heart_rate_max`).

`workout_scheduled` lists what is programmed, `workout_cancel` removes one by name or day (or all, after the user's
explicit go-ahead). WorkoutKit caps how many sessions may be scheduled at once
(`WorkoutScheduler.maxAllowedScheduledWorkoutCount`); past it, the tool says so instead of silently dropping one.

WorkoutKit traps rather than throws on a malformed plan, so `WorkoutDraftParser` refuses everything suspect first,
with a message the bot can act on: a range whose bounds are equal or inverted (the same pace twice becomes a single
threshold alert, an inverted pace range is put back in order), a heart rate ceiling without a floor (WorkoutKit wants
a positive lower bound, so it becomes `1...max`), a pace outside 2:00–30:00, a step with no end, an empty block, a
date in the past (brought back to now, or a bare day read as 9 am), and more than 50 steps, which the watch refuses.

Where the plan comes from is the bot's business: `health_workouts` and `health_heart` are there so a session is built
on what you actually run. Third-party training apps are not involved: they export their own sessions through the
same WorkoutKit path, from their own app.

## A workout recorded by Nuo's watch app

The Coach's screen on the watch (the bot whose tools include the `fitness` server) offers « Commencer une séance »:
strength, HIIT, run, ride or other. The watch app then runs its own `HKWorkoutSession` (`Watch/Workout/CoachWorkout.swift`)
and shows the time, the heart rate and the active calories, with pause, end and a button that opens a voice
conversation with the Coach. A banner on the home screen leads back to it while it runs, and a session left running by a
crash or a relaunch is taken back at launch (`recoverActiveWorkoutSession`).

The live screen also counts down. Intervals run on the workout's own clock, so a pause holds them; a rest runs on
the wall clock, like the iPhone's:

- Strength: the rest between two sets (« Repos »), 1:00, 1:30, 2:00 or 3:00 in one tap, the last length kept. It
  opens the same rest screen as the iPhone's Muscu rests (`WatchRest`), with a tap for each of the last three seconds
  and one at the end, and counts the sets.
- HIIT: the minute (`IntervalPlan.minuteClock`), with its number and the seconds left.
- One of the Coach's WODs, listed under the kinds: the movement under way with its reps and load, the seconds left in
  the interval, the next movement, the minute or round. EMOM and Tabata go step by step (Tabata's rests included),
  AMRAP and For Time are one step that lists the round. The wrist taps at each change and at 3, 2, 1, screen off
  too, and the WOD's end does not end the workout.

A rest started on the watch is not ended by the iPhone's « no rest », which the Muscu screen sends at each launch;
the iPhone starting a rest of its own replaces it.

## A session followed in the Coach's chat

A session adapted in the chat keeps its rests without the Muscu screen. Above the Coach's composer on the iPhone, a bar
(`CoachSessionBar`) shows the set under way with what « Série faite » will log (reps and load), then the rest with
« +30 s » and « Passer ». It also shows a plain « Repos » (1:00, 1:30, 2:00 or 3:00) when no session is started. That
rest has the same lock screen activity, haptic, notification and watch countdown as the Muscu screen's, but no sets.
A swap or an extra exercise the Coach links to (`nuo://muscu/use/…`, `nuo://muscu/add/…`) during a session keeps the chat
on screen, and the bar shows the new exercise.

The session planned by the Coach is one and the same in the chat and on the Muscu screen, and only the iPhone holds it
(`MuscuRun`). A set told in the chat is noted there by the Coach (`muscu_log`), which starts the session if needed; a set
ticked on the screen, in the bar or on the watch is read by the Coach (`muscu_session`) before it answers. The chip with
the session's name, the bar and the dumbbell lead to the screen; the screen's bubble leads back to the chat as it was
left, and a rest under way goes on. « Déjà commencée dans le chat », before starting, asks the Coach to note every set
told so far. The timer in the bar starts a rest without ticking a set, for one told to the Coach. In a superset told one
exercise at a time, the set waits for the others: « Série faite » logs only those. An iPhone out of reach refuses the
call and the Coach says so, since nothing is queued.

A rest started from that bar opens on the whole screen (`MuscuRestTimer`): the countdown in large digits in its ring, to
read from the bench, and it closes by itself at the end. Reduced, it leaves the chat usable and the bar keeps a large
countdown; a tap on it brings the timer back. The iPhone's screen stays on during that rest. Locked by hand, the lock
screen activity shows the countdown, then « Repos terminé », and the watch's Smart Stack shows the same activity in a
layout of its own; a tap there opens Nuo on the watch, on its rest screen.

On the watch, the Coach's screen shows the same set with « Série faite », sent to the iPhone, which logs it and starts
the rest. With no session on the iPhone, it offers a rest of the watch's own. A local notification marks the end
of that rest, because without a workout the app sleeps wrist down.

Before and during a session, an exercise Nuo has in 3D carries a « 3D » button (`MuscuExercise3DView`): a person does it
on the machine and turns under the finger, with the four steps of a repetition and what to avoid, then how to set the
seat, the backrest, the pulley, the feet and the load with a verdict for each position, then the muscles at work.
Eighteen exercises are there, a full body session and its replacements: leg press, hack squat, leg curl, leg extension,
pec fly, incline press, shoulder press, pulldown and row, each on its machine or with a cable or dumbbells, then the
triceps and biceps on a cable. `MuscuExercise3D` finds them by the name the Coach gave, and shows no button for an
exercise that only looks like them: another grip or another machine would show the wrong settings. In the lists, these
exercises show a picture of their 3D view instead of the machine's photo, and a tap on it opens the view. All of it is
in the app and works offline (`ios/Exercise3D/README.md`).

None of this touches Santé: no workout session, nothing read and nothing written, so Apple's Workout app can record
the session at the same time. The watch and the iPhone exchange the set's label, the rest's end and the taps
(`MuscuRestLink`), nothing else.

The WODs come from the iPhone, in the same WatchConnectivity context as the bots (`WatchWodsPayload`: the steps of
12 WODs at most, the newest first, within 12 KB so the context stays under WatchConnectivity's limit), each time the Muscu catalog changes, and the watch keeps the last list. They are training plans, not
health data, and the watch token still reads no `/api/muscu` route.

What it asks and what leaves the watch:

- Santé on the watch, its own sheet: write workouts, read heart rate and active energy. Nothing else.
- The figures stay on the watch and in Santé. No prompt carries them, the conversation button sends nothing by itself,
  and neither the iPhone app nor the gateway receives them from the watch.
- The finished workout is saved in Santé, which Apple syncs to the iPhone. There it is one workout among the others:
  the Muscu recap may show it, and a bot reads it only through the existing `health_*` tools, with the iPhone's
  consents, like a workout from Apple's app.
- The iPhone sends the watch its bots with their tool servers removed except `fitness`, the marker that tells the
  watch which bot is the Coach.

The watch keeps the session running with the screen off (`WKBackgroundModes: workout-processing`).
