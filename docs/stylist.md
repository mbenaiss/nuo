# Stylist and shopper

The user gives a direction ("an outfit for a wedding in March", "a sweater like this one, under 100 euros"), the bot
asks what is missing, shows photos to choose from, then finds the articles that match the choice. Every bot that uses
the shared browser can do it; what it learns of the user (sizes, brands, colors, budget) stays in its memory topic `style`.

`src/style/cli.ts` is the bots' command, `nuo-style` for a profile's agents:

- `guide`: the method, read by the bot when it needs it (`src/style/guide.ts`).
- `look "<words>"… [--on pinterest,instagram]` or `look <address>…`: opens the pages in the shared browser, scrolls,
  saves the photos in the bot's `artifacts/style/<name>/` and draws a numbered sheet the bot looks at. Works on any page of
  photos: a board, a post, a shop's list of articles (with each article's name and price).
- `shop <address>…`: reads up to 12 product pages, three at a time: price, old price, stock, sizes, material, photo, from
  the product data shops publish for search engines, then from the page.

The answer goes in two cards (docs/protocol.md): `::inspirations`, the board of photos to tap, then `::articles`. Their
photos are files of the bot's folder, published by the gateway: Instagram's addresses expire, and some shops refuse theirs
to an app.

## The wardrobe

The user sends photos of their clothes; the bot files each garment, with its own photo cut out of the one sent, then
dresses them from it: an outfit for the day, what would improve a look, what is missing, what no longer works.

- Two collections of `data.db` (`src/data/schema/012_garde_robe.sql`), read and edited in the app like any other:
  `garde_robe` (category, colors, seasons, styles, material, brand, size, state, the stylist's verdict) and `tenues`, the
  outfits offered, worn or refused. The outfits worn are what says how often a piece is (`portee_fois`, `portee_le`).
- `nuo-style wardrobe …` (`src/style/wardrobe.ts`) is the bots' command, `guide wardrobe` its method. It goes through
  `/api/wardrobe/…` (local token, `src/wardrobe/`): photos sent in a conversation never reach the bot's folder otherwise, and a
  profile's agents cannot write in `data/files/`.
- The photos are cut in the shared browser, from the box the bot gives in hundredths of the photo; 1,200 px at most.
- The iPhone shows a collection that has photos as a wall of photos, under the headings of the column it is sorted by.
- A piece given or sold is archived, never deleted. Nothing is said of unworn clothes before 14 days of outfits are known.

## Limits

- Pinterest shows a few photos only to a visitor who is not signed in. The user signs in once in the app's browser.
- The official APIs do not fit: Pinterest's searches the user's own pins (ten public ones per search, in beta), and
  Instagram's needs a business account, a review of the app and 30 tags a week at most. So the pages are read as the user's
  own browser shows them, a few at a time.
- A site that refuses automated visits is left alone: no captcha is solved and no protection avoided.
- The bot never orders, pays or creates an account: the article's button opens the shop.
