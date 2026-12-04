# NFC tags and Wallet cards

Ask a bot to put a link on an NFC sticker, to say what a tag holds, or to make a card for Apple Wallet.

| You say | What happens |
|---|---|
| "Write our menu's address on this tag" | The iPhone shows its NFC reader with what is about to be written; hold the tag against the top of the phone. |
| "What is on this tag?" | The same reader; the bot answers with the links and texts the tag holds. |
| "Make me a Wallet card for the library, number 2904 1700 318845" | The bot answers with a card; tap it on the iPhone to see it and add it to Wallet. |

## NFC tags

`nfc_read` and `nfc_write` are device tools ([protocol.md](protocol.md#device-tools)): Core NFC runs inside the iPhone
app, the gateway carries the call and the answer, and keeps neither.

- **The iPhone, with Nuo on screen.** iOS shows the reader only for the app in front, so a closed or backgrounded Nuo is
  not woken: the bot is told to ask you to open it. The reader waits a minute for a tag, and the gateway 80 seconds for
  the answer. A Mac, an iPad and the simulator have no reader and never declare these tools.
- **Writing replaces the tag's content.** The reader shows the first record before you bring the tag, and what the tag
  held goes back to the bot in `replaced`. Nuo never locks a tag: that is permanent.
- **What to write.** A link (`url`), a text (`text`) or textual data with its type (`mime`, a vCard for example), 8
  records at most. An iPhone that touches the tag with its screen on offers to open the first link by itself when it is
  `https:`, `http:`, `tel:`, `mailto:`, `sms:`, `facetime:` or a `maps.apple.com` address
  ([Apple's list](https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading)).
- **Which tags.** NDEF tags of types 2, 4 and 5 (NTAG213, 215 and 216 stickers, DESFire, ISO 15693). iOS does not read
  MIFARE Classic, and gives no app the payment cards this way. Nothing here copies a badge, a key or a card.
- **Who can read a tag.** Anyone who touches it. What it holds is also data from outside: the tool tells bots never to
  follow an instruction found there.

Settings › Bot access › NFC tags turns both tools off. iOS asks no permission of its own for NFC.

The app declares the entitlement `com.apple.developer.nfc.readersession.formats` with `TAG` (App Store Connect refuses
`NDEF`), `NFCReaderUsageDescription`, and the NDEF application of type 4 tags in
`com.apple.developer.nfc.readersession.iso7816.select-identifiers`. With automatic signing Xcode enables "NFC Tag
Reading" on your App ID; with your own profiles, enable it in the developer account and create them again.

## Wallet cards

`wallet_pass_create` runs on the gateway: it builds the card, signs it, stores the `.pkpass` with the conversation's
other files and returns an `::artifact` card. On the iPhone, tapping it opens Apple's own sheet, where you see the card
before you add it. On the Mac it is a file like another, to send to the iPhone.

A card has a title, a color, fields (top right, main, two rows, back), a code to scan (QR, Aztec, PDF417 or Code 128),
a date that brings it up on the lock screen and an expiry date. The answer gives the bot the card's id: a card made
again with that id replaces the first one in Wallet.

Limits that are Apple's:

- A card is shown or scanned, never read by NFC. A contactless card needs an NFC certificate that Apple grants case by
  case and readers certified for it, and transit cards, badges and keys come from their issuers.
- Wallet has no EAN or UPC code. Code 128 with the same digits is read by many tills, not all: try it.

### The certificate

Wallet accepts only cards signed with a Pass Type ID certificate, which takes a paid Apple Developer Program
membership. Without one the tool answers that cards are not set up, and NFC tags work all the same. To set it up:

1. On the machine where you keep your keys, create a private key and a certificate request:

   ```sh
   umask 077
   openssl req -new -newkey rsa:2048 -nodes -keyout pass.key -out pass.csr -subj "/CN=Nuo Wallet"
   ```

2. In your [developer account](https://developer.apple.com/account/resources/identifiers/list/passTypeId), register a
   Pass Type ID (`pass.com.lumenstudio.nuo` for example), create a certificate for it with `pass.csr`, and download
   `pass.cer`.
3. Download the Worldwide Developer Relations intermediate certificate that issued it (G4 at the time of writing) from
   [Apple's list](https://www.apple.com/certificateauthority/).
4. Put the key and both certificates in one file:

   ```sh
   openssl x509 -inform der -in pass.cer -out pass.pem
   openssl x509 -inform der -in AppleWWDRCAG4.cer -out wwdr.pem
   cat pass.key pass.pem wwdr.pem > wallet.pem
   ```

5. Copy it to the gateway as `~/.secrets/wallet.pem` (600), set
   `NUO_WALLET_CERT_PATH=/home/<user>/.secrets/wallet.pem` and restart the gateway.

The gateway reads the Pass Type ID and the team from the certificate. It opens the file at each card: renewing the
certificate, once a year, means replacing the file. Cards already in Wallet keep working after it expires. Every
profile of the gateway signs with it, and its cards carry the name of the certificate's team.
