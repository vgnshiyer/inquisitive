<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png">
    <img src="docs/logo-light.png" alt="inquisitive*" height="84">
  </picture>
</h1>

A reading app and personal library for the Mac. It keeps your books, PDFs and saved
articles in one place, opens them in a quiet reader, and lets you ask a model about what
you are reading, using a subscription or key you already have.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/home-dark.webp">
    <img src="docs/home-light.webp" alt="Home in Inquisitive, a window of glass on a desktop of pink clouds: the book to carry on with standing first, with two others you have started after it, this week's reading against a daily goal, one of your highlights, and what was added lately" width="860">
  </picture>
</p>

## What it does

- **A library of your own.** Add EPUBs and PDFs, or save an article from its web address.
  See it as a list or as a grid of covers. Everything is kept as plain files in a folder
  you can move (`~/Documents/Inquisitive` unless you choose another in Settings).
- **A reader.** Books and articles read as pages or as one scrolling column; PDFs scroll.
  Contents, find, footnotes that pop up beside the text, links inside PDFs, and six
  themes from white to black.
- **Highlights and notes.** Highlight in several colours and write notes in the margin.
  Home brings one of your highlights back each day.
- **Reading aloud.** A book or an article is read to you from the page you are on, each word
  marked as it is said, in one of six voices. Click a word to go on from there. A word you
  look up can be heard too. The voices are fetched once (112 MB) and speak on your Mac.
  They read English, and not PDFs yet.
- **Collections.** Group items under a name and a colour, by hand or by letting the model
  sort what is loose.
- **Home and Finished.** Home shows what to carry on with and how long you have read this
  week. Finished is a timeline of what you completed, month by month.
- **A window of glass.** Your desktop shows softly through the library's ground and its
  sidebar, or not, as you like.
- **Chat beside the page.** Ask about the book that is open. The model reads the book
  itself: it can look at the contents, read a chapter, search, see where you are, and go
  through your highlights. Chats are kept per book.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/library-dark.webp">
    <img src="docs/library-light.webp" alt="The Library in Inquisitive as a list: each row gives the title and author, the collection, when it was last read, and a ring showing how far you have read" width="860">
  </picture>
</p>

## The model is yours

Inquisitive has no account and no server of its own. In Settings you connect one or more
of:

- **ChatGPT**, by signing in.
- **Claude**, through Claude Code, if it is installed and signed in on this Mac.
- **An API key**, for Anthropic, OpenAI or any address that speaks OpenAI's API.
- **A local model**, such as one served by Ollama or LM Studio.

What you ask goes from your Mac to the model you chose, and nowhere else.

## Install

Download the `.dmg` from the [latest release](../../releases/latest), open it, and drag
Inquisitive to Applications. It is built for Apple silicon and signed with a Developer ID.

From version 0.2.15 the app is not notarized by Apple, so the first time you open a
downloaded copy macOS says it could not verify the app and does not open it. Open System
Settings, go to Privacy & Security, and under Security choose **Open Anyway** beside
Inquisitive. It asks once.

When a newer version is out, a row over Settings in the sidebar says so and opens the page
to get it from. To know, the app asks GitHub which release is the latest, once a day at
most; the question carries nothing about you or your library. What changed in each version
is in [CHANGELOG.md](CHANGELOG.md), which "What's new" at the foot of Settings shows.

## Run from source

Needs a recent Node and npm.

```sh
npm install
npm start
```

## Test

```sh
npm test
```

The tests start the real app off-screen on a small test library and drive it with real
clicks and typing. No account, key or model is touched: stand-ins answer in their place.
They need the `sqlite3` program (and `zstd`, on Node before 23.8), take about eight
minutes, and run one at a time.

## Package

```sh
npm run package
```

Builds `dist/Inquisitive-darwin-arm64/Inquisitive.app` and signs it with the Developer ID
Application certificate in your keychain, if there is one.

## Release

```sh
npm run release
```

Builds the app signed with the hardened runtime and puts it in
`dist/Inquisitive-<version>-arm64.dmg`, which is signed too. It needs a Developer ID
Application certificate in your keychain. With `NOTARIZE=1` it also has Apple notarize the
app and the image, which needs a paid Apple Developer membership and your notarization
credentials stored once under the name `inquisitive` (`release.sh` says how).

What a release says on GitHub is written beside it, in `dist/Inquisitive-<version>-notes.md`,
from that version's entry in `CHANGELOG.md`: the same words the app shows under "What's
new". A version with no entry there is not released.

## Where things are

| Path | What it is |
| --- | --- |
| `main.js`, `preload.js` | The app's window and what the page may ask of it |
| `library.js` | The library folder: files, the record of them, moving it |
| `chats.js` | Chats kept per book, and the tools a model reads the book with |
| `assistant.js` | Signing in with ChatGPT, and asking it |
| `connections.js` | Claude through Claude Code, API keys and local models |
| `pi.js` | Asking a model through the pi libraries, tool use included |
| `voice.js`, `voice/` | The voice that reads aloud: fetching it, how words are said, and [what it is made of](voice/CREDITS.md) |
| `renderer/` | The window itself: library, reader, chat, settings |
| `test/` | The off-screen tests and what they are held against |
| `docs/` | The pictures on this page and the [website](docs/site/README.md), previewed with `npm run site` |
