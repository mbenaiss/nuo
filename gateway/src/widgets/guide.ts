// What `widget_guide` answers: every block, with examples. Kept out of the tools' descriptions, which each
// conversation of each bot carries, to be read only by a bot about to make a widget.

export const WIDGET_GUIDE = `# Nuo widgets: what you can draw

A layout is a list of blocks, stacked top to bottom. Colors: "#RRGGBB" or accent, primary, secondary, green, red, orange, yellow, blue, purple, pink, teal, gray. Symbols: SF Symbols names ("airplane", "flame.fill"). Dates: "2026-12-24T18:00", local time.

## Words and figures
- header: text, symbol, color. A small title line.
- text: text, style (title, headline, body, caption, big), color, align (leading, center, trailing), lines; font (rounded, serif, mono), weight (light, regular, medium, semibold, bold, black), italic, size (8 to 96 points).
- metric: label, value, unit, caption, symbol, color; trend (up, down, flat) draws an arrow, delta what changed ("+3 %"), deltaColor (green for good news, red for bad).
- icon: symbol, size (10 to 120), color, colors (2 or 3, for the symbol's layers). A large symbol, for the weather or a mood.
- chips: items [{title, symbol, color}], max. Small colored labels that wrap.
- list: items [{title, subtitle, value, symbol, color, done, url, reminder}], max. done draws a check circle. reminder (a reminder's id) makes that circle tappable: it ticks the reminder off from the Home Screen. url opens on a tap on the row.
- countdown: to, label, format (timer 01:23:45, relative « in 3 days », date; bar or ring, with from: they empty by themselves). Counts on the phone with no refresh.

## Levels
- progress: label, value with total (or 0 to 1), caption, color. A bar.
- ring: value with total (both needed; 100 for a percentage), color, text (a few characters in the middle; left out: the percentage), symbol, label, caption, align. blocks: 1 or 2 rings nested inside, from the outside in (WHOOP, Apple Fitness), each with its own value, total or sql, color, text, label. Nested, a ring with a label is named in a legend, one without shows its value in the middle.
- gauge: value, min (0), max (100), zones [{to, color}] (the scale's colors, each up to a value), color (without zones), text (left out: the value), unit, symbol, label, caption. A dial with a marker: battery, tire pressure, UV index, a score with zones.
- dots: value and total (20 at most) with symbol ("drop.fill": 5 glasses out of 8) and color; or items [{title: "L", done, color}]: one circle each with its letter, for the days of the week. label, caption.

## Charts
- chart: kind line, area, bar, point or range (points with low and y: min and max of a day); points [{x, y, low, color}], 60 at most; goal (a dashed line), axis (true: first and last x, top value), label, color.
- split: kind bar or donut; parts [{label, value, color, text}], 8 at most; label, text (middle of the donut), caption. Shares of a whole: spending, macros, sleep stages.
- heatmap: days [{date: "2026-12-24", value}] over months, max (the value of the strongest color), label, color. A calendar of squares, a column a week, as many weeks as fit: habits, workouts.
- timeline: spans [{start, end, label, color, lane}], from and to (dates, or "07:00" and "22:00" for today; left out: the first and last span), label. Bars on a line of time with a mark for now: the day's meetings, a night's stages (lane: "Deep", "REM"…), a trip.

## Layout
- row: blocks (4 at most) side by side; align. column: blocks stacked, to put several in one side of a row. card: blocks on a rounded tile; background (left out: a light one), url. Three levels at most, no row right inside a row.
- button: text, url (https://…; nuo://bot/<bot id>/new a new conversation with a bot; nuo://reminders), symbol.
- divider, spacer (pushes what follows down).

## Drawing: anything else
drawing: width and height of the canvas (100 × 100 by default, scaled to the room there is), shapes drawn in order, 120 at most:
- path: d (an SVG path, every command). circle: cx, cy, r. ellipse: cx, cy, rx, ry. rect: x, y, w, h, radius. line: x1, y1, x2, y2. arc: cx, cy, r, from, to (degrees, clockwise from the top).
- text: x, y (its baseline), text, size, weight, anchor (start, middle, end). symbol: x, y (its center), symbol, size.
- each: fill, fillTo (bottom color of a gradient), stroke, strokeWidth, dash [on, off], opacity. Text and symbols take fill.
Use it for what no block draws: a body map, a plan, a face, a moon phase, a pictogram, a landscape that follows the weather. It has no sql: refresh it.
Example: {"type":"drawing","width":100,"height":60,"shapes":[{"kind":"circle","cx":78,"cy":16,"r":9,"fill":"yellow"},{"kind":"path","d":"M0 60 L30 22 L52 46 L68 30 L100 60 Z","fill":"blue","fillTo":"teal"},{"kind":"text","x":4,"y":12,"text":"1 850 m","size":9,"weight":"bold"}]}

## Live data: sql
sql on text, metric, list, progress, ring, gauge, countdown, chart, split, heatmap, timeline, dots, chips, icon: a read-only SELECT on data.db (collections, reminders, v_agenda, v_objectifs…) run each time the phone redraws. Its columns fill the block:
text → text, color. metric → value, label, unit, caption, trend, delta, color. list → title, subtitle, value, symbol, color, done, reminder, url. progress → value, total, label, caption, color. ring → the same and text. gauge → value, min, max, text, unit, label, caption, color. countdown → to, from, label. chart → x, y, low, color. split → label, value, text, color. heatmap → date, value (several rows of a day add up). timeline → start, end, label, color, lane. dots → value, total, or one row a dot: title, done, color. chips → title, symbol, color. icon → symbol, color.
A CASE on the value gives a zone's color: CASE WHEN score >= 67 THEN 'green' WHEN score >= 34 THEN 'yellow' ELSE 'red' END AS color.

## Places
blocks is the medium size (2 × 4 icons wide, about 338 × 158 points, 16 of margin) and stands in for every size not given:
- small: a square, about 158 points. Also shown in StandBy. One strong image or figure, 4 lines at most.
- large: twice as tall as the medium one. extraLarge: the iPad's widest.
- lock: the Lock Screen's rectangle, about 160 × 72 points, in one color; also the Apple Watch's rectangle and its Smart Stack.
- circle: one block (ring, gauge, metric, icon, text, countdown, drawing) for the Lock Screen's round size and the watch's. Left out: the first ring, gauge or figure found.
- inline: one block (text, metric, countdown), a few words on the line above the Lock Screen's clock and on watch faces. Left out: the first figure or text found.
Give each place its own layout when the widget is worth seeing there.

## Taste
One idea per widget, seen at a glance. Pick the form that shows the thing: a level is a ring or a gauge, a habit a heatmap or dots, a day a timeline, a share a donut, a scene a drawing. Two or three colors that mean something. Set a background (one color, or two or three for a gradient) when it gives the mood, with light text on a dark one. Avoid small text, lists of more than 4 rows in medium, and repeating a figure already in a ring.`;
