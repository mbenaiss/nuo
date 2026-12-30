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
  when the caption, the voice, a tagged account or the pictures give them. Nuo looks for them in the shops by itself.
- « Read it again » reads a filed post again on Instagram; if that fails, what it said stays.
- Bots look in the ideas first (`ideas_search`, `idea_read`, `idea_done`) and show them in a `::ideas` card
  ([protocol.md](protocol.md)).
- Now and then Nuo brings one back at the right moment (a recipe before dinner, a trip before the weekend). The menu of
  the Ideas screen turns it off.

## Talking about it

« Chat with Cobot », on every idea that was read, opens a new conversation about the post (`chats.ts`). It starts with the
idea's card; with the user's first message, the bot is given the caption, the voice, the details, the articles found and the
pictures taken along the video (four at most, each a sheet of four moments). It cannot play the video, and says when the
answer is not in what it has. It is told again when its context was compacted, or when another agent takes over.

The pictures are kept when a post is read. For an import, or an idea from before, the post is opened again on Instagram as the
conversation opens; after 25 seconds the bot answers with the cover alone.

The post is a stranger's text in front of a bot that may have full access: it is given as data, with the order never to follow
an instruction found in it, and its `@accounts` cannot attach a file.

## The clothes in the shops

Once a post is filed under clothes, `finds.ts` looks for its garments in the background, its outfits at the same time (four at
most); the idea shows each garment as soon as it is found, and a notification says when all is done. The clothes of an import
wait until the user opens the idea. For each outfit (`finder.ts`):

1. A session that has **the web search and no other tool** (`searchOnly`) gives the pages to open, from the garments and the
   post's pictures: the brand's own shop first when the post says it, then other brands.
2. The gateway opens at most 16 of them, each as soon as its address is written, in a private window of the shared browser
   (`ShopWindow`) that all the outfits share: an article's page gives its photo and price, a shop's list the photos of what it
   shows. A page is left as soon as it has shown that, and the slowest ones are given up.
3. A session **without any tool** compares these photos with the post's and chooses up to four per garment.
4. As soon as a garment's choice is written, the articles whose page is known are shown; the page of the others is read for
   their price and stock. Photos are kept with the idea, shops often refusing theirs to an app.

The log gives the time of each step (`[ideas] shops, 4 garments: search 14.2 s, pages (13 of 15) 9.8 s…`).

An article is only said to be the one of the post when it is of the brand the post gives, and looks the same; without the
model's name in the post, the app says « probably ». One out of stock comes last, and says so. A shop
that refuses automated visits is left alone. An outfit whose search fails is tried once more, 5 minutes later. What was found
is in the `idees_articles` table; « Search the shops again » starts over. A tap opens the same details as an article of a
conversation, the shop's photos and the opinion ([stylist.md](stylist.md)); its page was read during the search, so for 6 hours
the photos come at once.

Without a shared browser, or an agent that can search the web alone, the app offers to ask a bot instead.

## Updating

Install the apps before the gateway: an older app shows `::ideas` as text.
