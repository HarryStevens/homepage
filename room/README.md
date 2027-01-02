# The secret room

The office and the editor are separate builds. The public artifact never includes the PHP service, login configuration, or drafts. The local Node editor still works independently.

Run `npm run dev` and open `http://localhost:3000/`. Open the right bookcase and press **Unlock**. The development keypad accepts any password, including an empty one. The laptop lets you save local drafts, preview posts and try editing local collections in memory. Publishing, creating pull requests and saving to the repository are disabled in `npm run dev`.

On the hosted site, open the bookcase on the right of the office. Type, paste or autofill the existing password in the keypad display. You can also enter digits with the keys, use Backspace to correct a digit or press C to clear the field. Unlock opens the room. Tap the laptop to open the desktop and choose a shortcut. **Blog editor** opens the rich text writer. **← Desktop** saves pending draft edits before leaving the writer. **Secret room** returns to the room. Use **Start → Lock & exit** to end the session and return to the office.

## Edit the site

Open **Site admin** from the laptop desktop. It reads the current public files from GitHub. Changes apply only to the current site. The classic site keeps its own listings and artwork. On phones, tap an item to edit it and **← List** to return. Edits stay in this tab until you publish or discard them.

- **Blog links** edits the directory below posts from the writer. The two archived articles keep their slugs and local pages. Editing their source URLs changes the credit link.
- **Clips** controls the newspapers. Search, show or hide articles and move them up or down. The first visible one appears on the desk. Choose a library image or use **Upload…** to preview a new image. **Clear** removes the image from this clip. Some hidden entries have unavailable images. Replace or clear those before making the entries visible.
- **Projects** controls the library drawer. Edit project names, summaries and up to eight labeled links per project. Keep at least one visible clip and one project.

Upload up to eight JPEG, PNG, GIF or WebP images per batch, totaling up to 6 MiB. Each frame can have up to 24 megapixels. Animations can have up to 500 frames and 100 megapixels across all frames. The collector removes metadata and creates a WebP up to 1600 pixels on its longest side. The original stays private. Published images are public on GitHub even for hidden clips.

Choose **Review changes** and then **Publish** to queue the edits and any new images still in use. Only one batch can wait at a time. After submission, use **View commit** to inspect the changes and **Check deployment** to follow the build. If another edit conflicts, download the rejected changes before your next submission and reapply them to the current files.

## Install on Bluehost

1. Create `write.harryjstevens.com` with its own document root at `~/writing-room/public`. The private sibling directory **must be outside every domain's web root**. If Bluehost forces subdomains under public_html, stop and adapt the storage path before installing. Use a valid certificate and force HTTPS on this subdomain. Select PHP 8.3 or newer with sessions and cURL for this subdomain alone. Leave the main site's PHP setting alone until boxes is tested.
2. A separate hostname isolates browser sessions. Other PHP apps running under the same Unix account can still access private files. Keep those apps patched. Anyone who controls this account could read drafts and forge a queued post. The editor never needs a GitHub credential.
3. In cPanel Terminal run `mkdir -p ~/writing-room/private && chmod 700 ~/writing-room/private`. Confirm that the public folder exists. On the Mac, from the reviewed branch, run `npm ci && npm run room`. Upload only these files from the repository root. Substitute the verified SSH username and hostname.

```sh
sftp -i ~/.ssh/homepage_deploy -o BatchMode=yes -o StrictHostKeyChecking=yes -b - USER@HOST <<'SFTP'
cd writing-room
put .room/private/keypad.html private/keypad.html
put .room/private/inside.html private/inside.html
put .room/private/desktop.html private/desktop.html
put .room/private/admin.html private/admin.html
put .room/private/wide.webp private/wide.webp
put .room/private/square.webp private/square.webp
put .room/private/phone.webp private/phone.webp
put .room/private/editor.html private/editor.html
put .room/private/setup.php private/setup.php
put .room/public/* public/
SFTP
```

4. In cPanel Terminal run `/opt/cpanel/ea-php83/root/usr/bin/php ~/writing-room/private/setup.php` or use the host's PHP 8.3+ CLI equivalent. Set a unique password. Nothing is echoed. Config, drafts and server-side sessions stay in private. The login limit is eight failures per ten minutes across this single-author room. Sessions expire after two hours of inactivity.
5. Open https://write.harryjstevens.com/ in a private window. Test the keypad, the laptop, typing, saving, reloading, preview and locking. Check that the config cannot be downloaded. The editor is disabled on unexpected hosts and HTTP. Never put credentials in the repo, screenshots or chat.
6. Set the repository Actions variable `WRITING_ROOM_ENABLED` to `true`. Use the same production environment and pinned SFTP settings as the public site. Restrict that environment to main. The SFTP login should start in the home directory containing `writing-room`.
7. For an existing installation, close the editor after saving. Under **Actions → Writing room → Run workflow**, select **main** and **install**. This updates the PHP and editor files without changing config, drafts or the outbox. It does not run setup. Reopen the room and verify draft saving and preview. Revoke any previously created personal token. If an old config contains a token, rerun the updated setup to replace it and invalidate old sessions.

## Launch and publishing

1. When ready to launch the public site, set repository variable `BLUEHOST_DEPLOY_ENABLED` to `true` and run **Build and publish** on main. Verify the office and bookshelf. Run **Writing room → activate** on main to install the latest editor and create the private outbox. Scheduled checks require both flags and will fail if the outbox is missing. Reload the editor.
2. Publish only material ready for public disclosure. Confirmation queues a snapshot. Subsequent draft edits stay private. GitHub checks the outbox via SFTP every 15 minutes. Runs can be delayed or disabled after 60 days of public repository inactivity. Run **Writing room → collect** on main to check immediately. Disabling collection leaves pending submissions in place for the next enabled run.
3. The workflow validates and sanitizes each post for `posts/<slug>.json`. Site admin can update `data/blog.json`, `data/published.json` and `data/libraries.json` and add new artwork at `img/clip-<sha256>.webp`. Existing images stay intact. The collector validates each collection and checks its saved Git file version against the current main tree. It creates a single commit for the batch and fast-forwards main without forcing. A conflict stops the whole batch. The job’s temporary GitHub token needs **Contents: write** and **Actions: write**. Branch rules must permit this update.
4. The collector explicitly dispatches **Build and publish** because a push with that token does not start push workflows. Check both runs. The commit is public on GitHub even if deployment fails. Fix the build and rerun it or revert the commit. Retrying after an interruption can repeat the build without duplicating the commit.
5. With both flags enabled, pushing room changes to main also runs **Writing room → update**. It tests the private build and installs the allowlisted files over SFTP, preserving config, sessions, drafts and queued submissions. Manual **activate** remains available for recovery.

Drafts stay private until publication. Back them up separately. Existing posts created through this system can be opened by slug. An update requires the same URL and current GitHub file version. Older static blog pages are left untouched. Use small embedded images and stay under both the PHP request limit and 12 MiB.

## Room artwork

The generated door illustration also appears behind the swinging bookcase. The phone, square and wide interior paintings live outside the web root. PHP serves the selected painting only during an authenticated session. In `room/room.css`, the scene dimensions and each object's position and size are in pixels of the corresponding source painting. The laptop outlines in `room/inside.html` also define the click targets. Check all three compositions when moving the laptop or adding objects. Include new assets in `tools/room-assets.js` for both building and installing the room.

### Wall map

The cyan coastline uses [Natural Earth 1:110m land, v5.1.2](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_land.geojson) (public domain). Gold light shows relative population concentrations from [WorldPop 2020, University of Southampton](https://hub.worldpop.org/geodata/summary?id=24777) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), using [Naci Dilekli’s 10 km aggregation](https://github.com/ndilekli/covid-19-risk-map/tree/c5e77725cb3525312da209008fbb25db3af9c680) of the 1 km grid.

The renderer projects land and population cell centers together using Natural Earth I fitted to the display, cropping the view at 60° S. It keeps the strongest population signal in each output pixel, applies a nonlinear brightness curve, then adds a gold glow at three scales. Brightness is illustrative. The room serves the finished paintings without a runtime map service.

To regenerate the map from the repository root after `npm ci`, use GDAL, curl and unzip on a little-endian system.

```sh
work=$(mktemp -d)
curl -fLsS https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson -o "$work/ne_110m_land.geojson"
curl -fLsS https://raw.githubusercontent.com/ndilekli/covid-19-risk-map/c5e77725cb3525312da209008fbb25db3af9c680/ppp_2020_10km_Aggregated.zip -o "$work/population.zip"
unzip "$work/population.zip" -d "$work"
gdal_translate -of ENVI "$work/ppp_2020_10km_Aggregated.tif" "$work/population.bin"
node tools/room-map.js "$work" "$work/render"
```

The script checks the source hashes and writes `map.png` plus three room WebPs in the output folder. Review them before copying the WebPs to `room/`. To avoid re-encoding the surroundings, pass a third argument pointing to a folder of original `wide.png`, `square.png` and `phone.png` paintings. Otherwise the script uses the existing room WebPs as backgrounds.

## Test

Run `npm run room && node tools/test-room.js` with PHP 8.3+, Chrome and Node 24. This uses a disposable private folder, local PHP server and simulated queue receipts. Run `WRITING_ROOM_ENABLED=true npm test && npm run test:browser` for mocked GitHub writes and the enabled door. Production defaults to a decorative bookshelf.
