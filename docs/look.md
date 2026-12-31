# The look of the apps

The rules every screen follows, on iPhone, iPad, Mac and Apple Watch. The colours are in `ios/Nuo/Design/Theme.swift`.

## Colour

- Greys are neutral: no blue or violet tint, in light or dark. On iPhone the dark ground is black; on Mac it is dark grey.
- Orange marks what can be done or needs attention, nothing else. A screen has one filled orange button, with black text;
  the other actions are plain text in `Color.accentInk` or grey.
- A selected chip is `Color.inkFill` with `Color.onInk`; the others are `Color.chip`.
- No gradients, and no tinted card with a coloured outline. A colour that carries data (a chart, a food grade, a calendar,
  the good and bad of a result) stays.

## Layout

- Lists and grouped rows rather than tiles. Row icons are grey, without a tile behind them.
- San Francisco in the system text styles, so the text follows the size chosen in Settings. The large sizes are for the one
  thing that matters on the screen (the rest timer, a score).
- Translucency only on bars that float over content. What can be tapped is at least 44 points.

## Bots

A bot is a flat silhouette of its job in one colour (`ios/Shared/BotCharacter.swift`), chosen by its emoji, or by its name
when the emoji says nothing. Its eyes say what it is doing: asleep (gateway out of reach), awake, working, asking you
something, done. Notifications and menus, where a drawing doesn't fit, keep the emoji. A bot with its own picture keeps it.
