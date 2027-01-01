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
- The home starts with its shortcuts (conversations, projects, ideas, favorites): neutral cards, icon and name in the
  middle (`HomeShortcutLabel`), three side by side or two by two, one per line with larger text. What creates something is
  a plain `+` in the top bar, as everywhere on iOS. The tab bar stays whole while scrolling: minimized, it leaves one
  button at the left, off centre under the composer, which has the same edges.
- San Francisco in the system text styles, so the text follows the size chosen in Settings. The large sizes are for the one
  thing that matters on the screen (the rest timer, a score).
- The figures of a card are a `TileRow`: side by side, one under the other at the accessibility text sizes.
- What can be tapped is at least 44 points.
- A menu fits the screen without scrolling: what is used most in a row of icons at the top, groups under it, the rest in a
  submenu. Its icons are in the colour of the text (`.tint(Color.ink)`), not orange.

## Glass and keyboard

- Liquid Glass only on what floats: the composer, palettes, chips and buttons over a transcript, the actions at the bottom of
  a screen. Never inside a card or a list. `floatingBar` (`ios/Nuo/Design/FloatingBar.swift`) places such a bar: it has no
  ground of its own, the content fades under it, and the shared button styles turn to glass there. The glass is not tinted,
  except the orange of the one main action and a light neutral tint on a quick add field, which lies over rows of text.
- A tap or a scroll outside a field puts the keyboard away: `dismissesKeyboardOnTouch` on the content, before the
  `floatingBar`. A bar of buttons that is no use while typing takes `hiddenWhileTyping`.

## Apple Watch

- Black ground, grey rows and cards, system text styles. `ios/Watch/Views/WatchTheme.swift` holds the colours, the three
  text styles and `WatchButtonStyle`: a capsule as wide as the screen, orange with black text for the one main action, grey
  for the others. A microphone is a round button that follows the same rule.
- What must stay in reach under a scrolling screen (the reply in a conversation, « Set done ») goes in a `watchBar`, where
  the buttons are glass and the content fades under them. Nothing else is glass.
- A value the crown is changing turns white, like any selected choice. White is also the rest ring and the workout clock.
- On a watch face a bot is its silhouette, whatever its icon in the apps: most faces tint what they show.

## Bots

A bot is a flat silhouette of its job in one colour (`ios/Shared/BotCharacter.swift`), chosen by its emoji, or by its name
when the emoji says nothing. Its eyes say what it is doing: asleep (gateway out of reach), awake, working, asking you
something, done. Notifications and menus, where a drawing doesn't fit, keep the emoji. A bot with its own picture keeps it.

The bot editor also offers twelve sets of seven icons (`ios/Shared/BotIcon.swift`), each acting the same five states. Any
bot can take any icon. Five sets are drawn in the bot's colour from `ios/Shared/BotIcons/BotIcons.json`; the seven others are
pictures that keep their own colours, `<set>-<character>-<state>.heic` in the same folder. The no gradient rule doesn't
apply to them. The night lights (`lamp`) come from the app icon: the same porcelain pebble, whose light at the base is low
when the bot sleeps and fills it when it is done. Tinted widgets show the silhouette instead.

The bots move everywhere they are shown at 22 points or more (`BotAvatar`): awake they breathe, blink and sometimes sway,
asleep they only breathe, at work they hop, when they ask they jump twice and wriggle, done they jump for joy
(`BotMotion`). Each has its own moment, so a list doesn't breathe as one. Blinking needs eyes apart from the rest: the
silhouettes, the drawn sets, and the night lights, which have a picture with their eyes shut (`lamp-<character>-blink`);
the animals and the other pictures change pose when they sleep, so they don't blink. Nothing moves in the grids to choose
from, in widgets, on the watch, for a bot with its own picture, nor with Reduce Motion.

Settings › Bot Icons gives one set to every bot at once (`BotIconSet`): each keeps its character from another set, else takes
the one of its job, and two bots share a character only once the seven are taken.

## Settings

The same groups on iPhone and Mac: this device, the bots, what the bots use, the gateway and computers. What the bots use
is Connectors (accounts and services outside Nuo) and Bot Access (what each device lets them use: location, Health,
folders). Each page says what the other one is for, and the calendars link to their own switch in Bot Access. A setting
has one place: the Google accounts and the calendars are with the other connectors, the terminal and the code with the
computers. The iPhone's first page only leads to other pages, apart from the first name and the theme.
