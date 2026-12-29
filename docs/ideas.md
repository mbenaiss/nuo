# Ideas from saved Reels

The user shares an Instagram Reel or post to Nuo, with nothing to choose. Nuo reads it, files it by subject and keeps
what it says in a form that can be used: a recipe to cook, places on a map, exercises, clothes, a tip, a habit to try.

## Sending

- **The share sheet** (`ios/Share/IdeaViews.swift`) shows a single button when what is shared is one Instagram post
  (`IdeaLink.swift`): `POST /api/ideas {url, note?}`, the only address of the ideas its token opens. « Give it to a bot
  instead » goes back to the usual composer.
- **A bot**, when the user gives a link in a conversation: the `idea_save` tool.
- **Instagram's export** for what is already saved: Instagram has no API for saved posts, but gives the user their list in
  « Download your information ». The zip, or the JSON or HTML file in it, goes to `POST /api/ideas/import`, which keeps only
  the links of the saved posts (`src/ideas/links.ts`). They are read one at a time, every few minutes.

## Reading (`gateway/src/ideas/`)

1. `reader.ts` opens the post in a private window of the shared browser, never signed in to the user's account, and takes
   its caption, its photos or pictures along the video, and its sound, transcribed when the gateway has a transcription.
2. `model.ts` asks a model in a session that has **no tool**: a post is a stranger's text, and the worst it can do is be
   filed wrong. `reading.ts` holds the prompt and checks every field of the answer.
3. `service.ts` files the idea. The subjects are the user's (recipes, trips, sport, clothes, tech, habits to begin with);
   Nuo adds one when none fits, and asks one question only when two fit as well as each other.
4. A notification says where the post went; several sent in a row make one.

A post that is private, deleted or limited by age cannot be read: it stays in the list with its link, for the user to file.
When Instagram asks everyone to sign in, everything waits, from 15 minutes to 12 hours. No captcha is solved.

## Using

- Two collections of `data.db` (`src/data/schema/013_idees.sql`), like any other: `idees`, `idees_sujets`.
- The Ideas screen (`ios/Nuo/Features/Ideas/`) shows the subjects, the question to answer, the latest ones and a search;
  each idea opens the sheet of its kind.
- An idea goes on: ingredients to the groceries list, exercises to Muscu, a habit to the goals for 7 days, a reminder.
  Clothes are listed outfit by outfit, next to the wardrobe ([stylist.md](stylist.md)), with the brand and the model only
  when the caption, the voice, a tagged account or the pictures give them. Looking for one asks a bot for the exact piece
  first, then for close ones, each said to be one or the other.
- « Read it again » reads a filed post again on Instagram; if that fails, what it said stays.
- Bots look in the ideas first (`ideas_search`, `idea_read`, `idea_done`) and show them in a `::ideas` card
  ([protocol.md](protocol.md)).
- Now and then Nuo brings one back at the right moment (a recipe before dinner, a trip before the weekend). The menu of
  the Ideas screen turns it off.

## Updating

Install the apps before the gateway: an older app shows `::ideas` as text.
