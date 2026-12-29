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

## The details of an article

Tapping an article shows what the bot wrote at once, then what `src/articles/` finds: the app asks for the page and for the
opinion separately, so that the photos do not wait.

- The page is opened in the shared browser (`readArticle`): every photo, from the published product data or from the gallery
  around the main photo when it holds more (`readGallery` in `src/style/page.ts`, 12 at most), sizes left, material,
  customers' rating, stock. The app loads the photos from the shop; one that refuses leaves the carousel.
- The opinion (score out of 10, a verdict, for and against, the facts worth knowing) comes from a session of its own, without
  any tool, like the titles of conversations: the page is a stranger's text. It judges the material and the making against
  the price first, then the use the user will have of it, then what customers say; the prompt is in `reviews.ts`.
- When the bot is a stylist, its memory topic `style` and the wardrobe go with the page. For a bot whose agent cannot run
  without tools, another agent that can judges the page alone, if it is signed in, without what the bot knows of the user;
  otherwise the app shows no opinion.
- Both are kept 6 hours in memory. A page that cannot be read is tried again the next time, and the opinion then rests on
  the card, which the app says.
- Only the public address of a shop is opened: no IP address, port, or name of the local network. Nothing in a secret
  conversation.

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
