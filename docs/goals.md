# Goals and habits

Tell a bot what you want to keep up, and Nuo follows it for you: it counts what you did in Apple Health and Muscu,
tells you when a goal is reached, and in the evening proposes a free slot of your calendar for what is still missing.

| You say | What happens |
| --- | --- |
| "I want to work out 3 times a week" | `goal_save` (workouts, 3 a week). Every session in Health or Muscu counts. |
| "Run twice a week, 30 minutes at least" | Only running workouts of 30 minutes or more count. |
| "10,000 steps 5 days a week", "7 hours of sleep" | Days with enough steps, nights with enough sleep, read in Health. |
| "Meditate 4 times a week" | A habit with no data behind it: you tell the bot when you did it (`goal_check`). |
| "Where am I with my goals?" | `goals_list`: done / target, what was done each day, slots already blocked, free slots. |
| "Block me a slot for the third session" | `goal_block` puts « 🎯 <goal> » in your Apple calendar, with an alert 30 minutes before. |

## How it is counted

- **Workouts**: Health's workouts (the Apple Watch and every app that writes to Health) and the workouts the coach
  logged with Muscu. The watch usually records a Muscu session too, so a day counts the larger of the two, not both.
  A workout shorter than 15 minutes does not count (`threshold` changes it). A goal on some sports (`types`: running,
  cycling, swimming…) reads Health only, unless its `sources` name Muscu.
- **Steps, exercise minutes, sleep**: the days (nights) of the period whose figure reaches the threshold.
- **Manual**: the days ticked with `goal_check`.
- A week runs Monday to Sunday, a month over its calendar days, in Paris time.

The gateway reads Health through the iPhone (the same access as the bots' `health_*` tools, Settings › Bot access),
every 3 hours between 7:00 and 23:00, after a Muscu session, and whenever a bot asks. When the iPhone does not answer,
the progress keeps what was counted before and says so; a goal with nothing to read shows « À vérifier », and no slot
is proposed on a guess.

Status: **Atteint** (reached), **En bonne voie** (on track), **En retard** (behind a steady pace), **Manqué** (more
left than days to do it in), **À vérifier** (nothing could be read). Reaching a goal sends one notification.

## The evening follow-up

The bot that created a goal gets a task « Goal follow-up » (every day at 18:00, Paris; change or pause it like any
task). At 18:00 the gateway checks the goals first and **runs the bot only when one needs a slot**: what is left no
longer fits without planning (one free day to spare or less), or the goal is behind the pace. The bot then proposes
free slots with a card; picking one blocks it in the calendar. A goal is not proposed two days in a row unless it is the
last chance, and a slot already blocked counts as planned.

Free slots come from the merged calendar (the calendars that count for availability), one a day, on days with nothing
done or planned yet, in the goal's `hours` (default: weekdays 07:00–09:00, 12:00–14:00, 18:00–21:00; weekends
09:00–12:00, 16:00–19:00), at least an hour ahead, with 15 minutes kept free on each side.

## In the app and on the Home Screen

Goals are the **Objectifs** collection (table `objectifs`, view `v_objectifs`): edit the target, the period, the
threshold or the hours there like any row. The view adds the current period's `progression` (« 2 / 3 »), `statut`,
`fait`, `debut_periode`, `fin_periode` and `verifie_at`. Ask a bot for a widget and it reads that view, for example:

```sql
SELECT titre AS title, progression AS value, statut AS subtitle FROM v_objectifs WHERE archived_at IS NULL
```

The gateway writes the progress in `objectifs_suivi`, ticks in `objectifs_coches` and blocked slots in
`objectifs_creneaux`, so a refresh does not fill the collection's history.
