# Favorites

A heart on the cards of a conversation keeps what they show: an article, an outfit, a recipe, a trip, a place, an idea…
Everything kept is in one list, on the home of the iPhone and in the sidebar of the Mac, with a filter for each kind.

## Which cards have a heart

- One for each article, outfit and idea of a card that shows several, and for each photo of an inspirations board.
- Recipes, meals, workouts, places, flights, trains and directions, events, contacts, links, photos, music, products,
  files, and facts with a title.
- None for what only holds for a moment (weather, a stock, a parcel, a chart, the home) nor for what waits for an answer
  (a question, an email to send, a service to connect).
- An article found for an idea, and the idea itself, also have one on their own screen.
- No heart in a secret conversation: nothing is kept from it, and the gateway refuses it.

## What is kept

A row of the `favoris` collection (`gateway/src/data/schema/015_favoris.sql`): the title and picture for the list, and the
card's own `::kind {json}` line, which draws it again as it was, even once the conversation is deleted. An idea opens its
screen instead, always up to date.

`ios/Nuo/Cards/CardFavorite.swift` says, for each card, what names the thing: an article's address, a recipe's name, a
flight's number and date. The same thing shown again by another bot has its heart already filled. A card added to the app
gets a heart by a case there and a `FavoriteButton` in its view.

The bots read the collection like any other, and copy the `carte` column to show a favorite again. The routes are in
[protocol.md](protocol.md#favorites). An app shows hearts once its gateway has these routes: either can be updated first.
