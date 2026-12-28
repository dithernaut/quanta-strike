# Publishing

Two things ship: the fonts, as a GitHub release, and the npm package. They share one
version number. Build once, publish both, then update the Homebrew tap.

Nothing here runs automatically. Every publish step is yours to run.

## The chain

```
VERSION  →  the fonts  →  package/package.json
```

`VERSION` at the repo root holds the release number. The build stamps it into every
font. `build-package.sh` reads it back out of a font and writes it into the package.
So the fonts and the package always agree, and you only decide the number once.

## Before you start

- Work on a clean tree. The build overwrites `build/`, and you want to see what
  changed.
- Decide the version. Look at `cat VERSION` and pick your bump.
- Follow semver. A new strike is a minor bump. A redrawn glyph is a patch. Anything
  that changes metrics or renames a family is a major bump, because it will move text
  on somebody's page.

## 1. Build

Build with Nerd Fonts. The release should carry every artifact, and Nerd Fonts are
opt-in, so ask for them here.

```bash
./build.sh --nerd-fonts
```

Answer the version prompt. It shows the current number first.

```
Current: 0.1.0 (from ./VERSION)
    1) patch bump
    2) minor bump
    3) major bump
    4) custom (same for all)
    5) keep
```

The build writes the new number back to `VERSION` when it succeeds. It also runs
`scripts/verify-pixel-grid.py`, which refuses to ship a font that broke the pixel grid. If
that guard fails, stop and fix the art. Do not publish around it.

## 2. Check the build

Read the summary. It prints the version and every output folder.

Then check a font yourself:

```bash
python3 -c "import fontforge; print(fontforge.open('build/ttf/quanta-strike/quanta-strike-16-regular.ttf').version)"
```

That number must match `VERSION`. If it does not, the build did not finish. Run it
again.

Confirm `OFL.txt` sits in every folder that holds fonts. The OFL requires the licence
to travel with them.

```bash
find build -name OFL.txt
```

## 3. Assemble the npm package

```bash
./build-package.sh
```

It copies the WOFF2 files into `package/fonts/`, generates the CSS that points at
them, copies the licence, and writes the version it found in the fonts into
`package/package.json`. The generated fonts and CSS stay gitignored.

Read the version line it prints. It must match `VERSION`.

```
Version: 0.1.0 (fonts and package agree)
```

## 4. Commit

Commit both version files together. The build output stays out of git.

```bash
git add VERSION package/package.json
git commit -m "Release $(cat VERSION)"
git tag v$(cat VERSION)
git push && git push --tags
```

Tag that commit. Then anyone can rebuild that exact release.

## 5. Publish the GitHub release

Package the completed build:

```bash
./release.sh
```

The script recreates `dist/` and produces separate, stable asset names:

- `dist/quanta-strike.zip` — standard TTF and WOFF2 builds, excluding Nerd Fonts
- `dist/quanta-strike-nerd.zip` — mono Nerd Font TTFs, when built with `--nerd-fonts`
- `dist/quanta-strike-console-psf.zip` — console PSF fonts, when built with `--psf`

The stable names let outside links point at
`…/releases/latest/download/quanta-strike.zip` without a version in the URL.
Each archive unpacks into `quanta-strike/`. The script also prints SHA-256
checksums for the Homebrew casks and the commands for creating or updating the
GitHub release. It does not touch git or GitHub itself.

### Optional: console PSF asset

Console PSF is opt-in. The main zip skips it. For a separate download aimed at
Raspberry Pi / Linux framebuffer users:

```bash
./build.sh -y --psf --psf-scale 2          # or interactive, say yes to PSF
./release.sh
```

Anyone can build PSF from
a clone with `./build.sh --psf`.

Create the release on GitHub, point it at the tag, and attach the zip(s). Name
the release after the version.

## 6. Publish the npm package

Look inside the tarball before you send it:

```bash
cd package && npm pack --dry-run
```

Then publish.

```bash
cd package && npm publish
```

## 7. Update the Homebrew tap

Once both ZIPs are live on GitHub, edit the two casks in
[dithernaut/homebrew-tap](https://github.com/dithernaut/homebrew-tap). Set each `version` to the number in `VERSION`
without the `v` prefix. Set each `sha256` to the matching checksum printed
by `./release.sh`.

| Cask in the tap                     | GitHub release asset     |
| ----------------------------------- | ------------------------ |
| `Casks/quanta-strike-fonts.rb`      | `quanta-strike.zip`      |
| `Casks/quanta-strike-fonts-nerd.rb` | `quanta-strike-nerd.zip` |

`./release.sh` outputs the sha. To check again, run:

```bash
shasum -a 256 dist/quanta-strike.zip dist/quanta-strike-nerd.zip
```

The URLs already include the version variable. If strikes, weights or paths
changed, update the `font` entries to match the TTF paths in each ZIP.
The console PSF archive has no cask.

Publish both cask changes together on the tap’s default branch.
`livecheck` detects releases but leaves the cask files unchanged.

## 8. Check what you shipped

Refresh the tap and fetch both archives to verify the URLs and checksums.

```bash
brew update
brew fetch --cask dithernaut/tap/quanta-strike-fonts
brew fetch --cask dithernaut/tap/quanta-strike-fonts-nerd
```

Check the npm version.

```bash
npm view quanta-strike version
```

Load the CDN copy in a browser and confirm the fonts resolve:

```
https://cdn.jsdelivr.net/npm/quanta-strike/utilities.css
```

jsDelivr caches for a few minutes after a publish, so give it a moment.

## Quick reference

```bash
./build.sh --nerd-fonts        # 1. build, answer the version prompt
cat VERSION                    # 2. check the number
./build-package.sh             # 3. assemble the package
git add VERSION package/package.json
git commit -m "Release $(cat VERSION)"
git tag v$(cat VERSION) && git push && git push --tags
./release.sh                    # 5. create separate standard, Nerd and optional PSF assets
(cd package && npm publish)    # 6. send the package
# 7. Update both casks in ../homebrew-tap with VERSION and the ZIP checksums.
```

## Checklist

Every release:

- [ ] `./build.sh --nerd-fonts` (no `--psf` unless you also want a console asset)
- [ ] `./build-package.sh`, version line matches
- [ ] `git add VERSION package/package.json && git commit -m "Release $(cat VERSION)"`
- [ ] `git tag v$(cat VERSION) && git push && git push --tags`
- [ ] `./release.sh`; attach `dist/quanta-strike.zip` and `dist/quanta-strike-nerd.zip` to the GitHub release
- [ ] Optional: build with `--psf` first and attach `dist/quanta-strike-console-psf.zip` too
- [ ] `cd package && npm pack --dry-run`, read the list
- [ ] `npm publish`
- [ ] `npm view quanta-strike version` shows the new number
- [ ] Update and publish both Homebrew casks with the matching ZIP checksums
- [ ] Run `brew update` and fetch both casks as shown above
