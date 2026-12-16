#!/bin/sh
# Builds what a release carries: `npm run release`.
#
# The app is packaged and signed with the Developer ID Application certificate in the
# keychain, with the hardened runtime (the packager's own signing does it: @electron/osx-sign).
# It is put in a disk image beside a shortcut to Applications, and the image is signed too.
# What comes out is dist/Inquisitive-<version>-arm64.dmg, which another Mac stops the first
# time the app in it is opened, until it is allowed in System Settings (the notes say how);
# dist/Inquisitive-<version>-arm64.zip, the same app zipped, which is what an app
# already installed fetches to update itself (main.js), so a release carries both, under those
# names; and beside them dist/Inquisitive-<version>-notes.md: what the release says on GitHub,
# made from this version's entry in CHANGELOG.md (the same words the app shows under "What's
# new"), with how to install it and the image's checksum. A version with no entry there is
# not released.
#
# With NOTARIZE=1 the app and the image are also sent to Apple to be notarized, and the
# ticket is stapled to each: then they open on another Mac with no warning, and the notes
# say so. That needs a paid Apple Developer membership in force. It asks Apple with
# credentials kept in the keychain under a name, which you store once yourself (it asks for
# your Apple ID, an app-specific password and your team ID):
#
#   xcrun notarytool store-credentials inquisitive
#
# The name is "inquisitive" unless NOTARY_PROFILE says another.

set -eu
cd "$(dirname "$0")"

profile="${NOTARY_PROFILE:-inquisitive}"
notarized="${NOTARIZE:-}"
identity="$(security find-identity -v -p codesigning | awk '/Developer ID Application/ { print $2; exit }')"
[ -n "$identity" ] || { echo "No Developer ID Application certificate is in the keychain." >&2; exit 1; }
version="$(node -p "require('./package.json').version")"
app="dist/Inquisitive-darwin-arm64/Inquisitive.app"
image="dist/Inquisitive-$version-arm64.dmg"
zipped="dist/Inquisitive-$version-arm64.zip"
notes="dist/Inquisitive-$version-notes.md"

# What the release says, from this version's entry in CHANGELOG.md: its opening line, how to
# install it, what changed, and (given one) the checksum of the disk image.
release_notes() {
  node - "$version" "${1:-}" "$notarized" <<'JS'
const [version, sum, notarized] = process.argv.slice(2);
const parts = require('fs').readFileSync('CHANGELOG.md', 'utf8').split(/^## /m).slice(1);
const part = parts.find((p) => p.split(/[ \n]/)[0] === version);
if (!part) { console.error(`CHANGELOG.md has no entry for ${version}: write one ("## ${version} - <the day>") before releasing.`); process.exit(1); }
const [opening, ...rest] = part.slice(part.indexOf('\n') + 1).trim().split(/\n\s*\n/);
console.log([
  opening,
  `**Install:** download \`Inquisitive-${version}-arm64.dmg\`, open it, and drag Inquisitive to Applications, replacing the copy that is there. Built for Apple silicon.`,
  notarized
    ? 'The app and the disk image are signed with a Developer ID and notarized by Apple.'
    : '**The first time you open it:** the app is signed with a Developer ID but is not notarized by Apple, so macOS says it could not verify the app and does not open it. Open System Settings, go to Privacy & Security, and under Security choose **Open Anyway** beside Inquisitive. It asks once.',
  '**In this release**',
  ...rest,
  ...(sum ? [`SHA-256 of the disk image: \`${sum}\``] : []),
].join('\n\n'));
JS
}
release_notes > /dev/null # (stops here, before anything is built, if there is no entry)

# Sends a file to Apple and waits for the answer; anything but "Accepted" stops the release,
# with what Apple said of it. A connection that drops does not: the file is sent again (three
# times at most), and once Apple has it, the answer is asked for again until it comes.
notarize() {
  id=""
  for try in 1 2 3; do
    sent="$(xcrun notarytool submit "$1" --keychain-profile "$profile" 2>&1)" && id="$(echo "$sent" | awk '/^ *id:/ { print $2; exit }')"
    [ -n "$id" ] && break
    echo "$sent" | tail -3 >&2
    [ "$try" = 3 ] || echo "Not sent: sending it again" >&2
  done
  [ -n "$id" ] || exit 1
  heard=""
  for try in 1 2 3 4 5 6 7 8 9 10; do
    heard="$(xcrun notarytool wait "$id" --keychain-profile "$profile" 2>&1)" && break
    echo "No answer yet: asking again" >&2
    heard=""
    sleep 20
  done
  echo "$heard" | tail -3
  if ! echo "$heard" | grep -q 'status: Accepted'; then
    xcrun notarytool log "$id" --keychain-profile "$profile" >&2 || true
    exit 1
  fi
}

echo "Packaging and signing $version"
npm run --silent pack -- --osx-sign.identity="$identity"
codesign --verify --deep --strict "$app"

if [ -n "$notarized" ]; then
  echo "Notarizing the app"
  ditto -c -k --keepParent "$app" dist/Inquisitive.zip
  notarize dist/Inquisitive.zip
  rm dist/Inquisitive.zip
  xcrun stapler staple "$app"
fi

# The app as an installed one fetches it to update itself: zipped once it carries its ticket,
# if it is to have one.
echo "Zipping the app"
rm -f "$zipped"
ditto -c -k --sequesterRsrc --keepParent "$app" "$zipped"

echo "Making the disk image"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
ditto "$app" "$stage/Inquisitive.app"
ln -s /Applications "$stage/Applications"
rm -f "$image"
hdiutil create -volname Inquisitive -srcfolder "$stage" -ov -format UDZO -fs HFS+ "$image" > /dev/null
codesign --sign "$identity" --timestamp "$image"

if [ -n "$notarized" ]; then
  echo "Notarizing the disk image"
  notarize "$image"
  xcrun stapler staple "$image"
fi

# What Gatekeeper makes of each, as another Mac would ask it. (Not notarized, each is
# turned away as "Unnotarized Developer ID": that is the answer to expect, and not a fault.)
if [ -n "$notarized" ]; then
  spctl -a -t exec -vv "$app"
  spctl -a -t open --context context:primary-signature -vv "$image"
else
  spctl -a -t exec -vv "$app" || true
  spctl -a -t open --context context:primary-signature -vv "$image" || true
fi
echo "Made $image"
echo "Made $zipped"
shasum -a 256 "$image"
release_notes "$(shasum -a 256 "$image" | awk '{ print $1 }')" > "$notes"
echo "Made $notes"
