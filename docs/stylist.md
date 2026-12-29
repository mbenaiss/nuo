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

Limits:

- Pinterest shows a few photos only to a visitor who is not signed in. The user signs in once in the app's browser.
- The official APIs do not fit: Pinterest's searches the user's own pins (ten public ones per search, in beta), and
  Instagram's needs a business account, a review of the app and 30 tags a week at most. So the pages are read as the user's
  own browser shows them, a few at a time.
- A site that refuses automated visits is left alone: no captcha is solved and no protection avoided.
- The bot never orders, pays or creates an account: the article's button opens the shop.
