# Inquisitive website

From the repository root, run `npm ci` if you need dependencies, then `npm run site`.
This builds the static files and serves them at [localhost:4173](http://localhost:4173/)
with Python 3. Run `npm run site:build` to refresh the output after edits.

The build stages only the public files in `dist/site/`. Keep asset paths relative
so the page also works at `/inquisitive/`. The download buttons use the version in
`package.json` and the disk image name from `release.sh`.

## Local previews

Use [the shelf](http://localhost:4173/) to try the interactive reader, or go
straight to [Moby-Dick](http://localhost:4173/?book=2701).
The chat plays two prewritten exchanges per excerpt. Select words to highlight
them or add a note. With chat open, hover or click the dot beside a passage.
Close chat on a wide screen to edit the note directly in the margin. Highlights
and notes stay in memory until the page reloads.

## Publishing

[The live site](https://vgnshiyer.me/inquisitive/) uses GitHub Pages.
Run **Publish Inquisitive website** from the Actions tab on the branch
you want to publish. Pushing a change or tagging a release leaves the site alone.
The workflow checks for the matching Mac disk image before uploading the site.
Run it again after an app release to update the version and download link.

## Assets and checks

- The shelf uses the Mac app's 3D renderer, custom jackets and short public-domain
  excerpts. Each source number in `books.js` links to its Project Gutenberg edition.
- The Home and Library pictures come from the project README. Reader and Book
  chat use the same window and a sample of *Moby-Dick*. The conversation is an example.
  The sky behind them is [this photo](https://www.pexels.com/photo/white-clouds-2217366/)
  from Pexels, free to use.
- Check a spine, drag the cover, open the excerpt and switch paper tones. The arrow
  keys select books, Enter reads and Escape returns to the shelf. With WebGL off,
  each spine opens an excerpt directly.
- Try the four tour views in both modes. Check a narrow phone and a laptop.
  The installation instructions should appear when the Mac download starts.
