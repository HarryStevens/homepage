# Harry Stevens’ office

The site builds to plain HTML, CSS, JavaScript, fonts and images in `dist/`. It expects the root of a domain. Bluehost needs only static file hosting with SFTP. Node, the local editor, GitHub access and drafts stay off the web server.

## Run locally

Use Node.js 24, npm and Python 3. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Once the server starts, it opens `http://localhost:3000/` in a new tab in your default browser. If no tab opens, visit that URL manually on the same computer.

Open the right bookcase and press **Unlock**. The development keypad accepts any password, including an empty one. Click the laptop to open its desktop. **Blog editor** saves local drafts and previews posts. **Site admin** lets you try edits to the three local collections in memory. Publishing, creating pull requests and saving to the repository are disabled in `npm run dev`.

The development server rebuilds on source changes. Refresh the browser after the terminal prints the build counts. To serve a completed build without watching, use `npm run build` and `npm run preview`.

- The newspapers, laptop, cabinet and plaque below the frame carry permanent labels for Articles, Blog, Libraries and Old site. Their outlines glow on hover or keyboard focus.
- Click the brass cup to the left of the laptop to draw on the office. Choose a swatch or click the rainbow strip for a custom color. The eraser cuts through both ink and scenery. Use **Undo**, **⌘Z** on Mac or **Ctrl+Z** on Windows to reverse one stroke, including erasures. **Back to office** or Escape discards the drawing and restores the room.
- The clock follows the visitor’s local time. Click the lamp to toggle it. Switching off the wall lights turns the pointer into a glowing orb with the lamp off. You can then turn the lamp on separately. Restoring the room lights also restores the earlier lamp setting.
- Open the filing cabinet for the open-source libraries in `data/libraries.json`. Select a tab, press the arrow keys or swipe sideways to change folders. Each card is a link. The cabinet uses `/#libraries` and accepts old `/#blocks` bookmarks.
- The six prints, globe, bust, window, rotating clock and alocasia open their original block pages. The glass placard beside the globe opens [Boxes](https://harryjstevens.com/boxes/). The books beside the clock open Goodreads. The two brass placards link to Twitter and GitHub. Snow and steam run on small canvases, with a still frame for visitors who prefer reduced motion.
- With the wall lights off, tap empty space to move the orb or drag it with one finger. A drag can start on a link or button without activating it. Tap the object to use it.
- Escape returns to the office or restores the lights. External articles and blocks open in new tabs so the office stays available.
- Three.js projects the painted room onto the fixed-camera geometry in `office/room.js`. The orb travels around the furniture and casts soft shadows in WebGL2. A CSS spotlight works without WebGL. Motion preferences are respected for transitions and particles.

## Review the office

Open [Room studies](http://localhost:3000/review/) while the site is running. Select a room for a live preview, rotate it or enter a width and height in CSS pixels. The highlighted preset follows the current aspect ratio. The percentage shows the scale used to fit that viewport into the preview. A specific size can be bookmarked, for example `/review/#375x667`.

The development room runs on loopback, uses the local editor and saves drafts in `.drafts/`. No PHP setup or production password is needed. Run `WRITING_ROOM_ENABLED=false npm run dev` to disable the local room. Standalone builds with `npm run build` require `WRITING_ROOM_ENABLED=true` to link to the separately installed hosted room.

The office chooses a composition by viewport width divided by height. The camera crops the margins uniformly between breakpoints. The room fits in one viewport. Long collections still scroll after opening.

| Layout | Width / height | Composition |
| --- | --- | --- |
| Phone | Below 0.59 | Deep desk, clippings in front of the laptop, two prints |
| Portrait | 0.59 to below 0.85 | Wider desk, mantel books and brass social links |
| Square | 0.85 to below 1.16 | Four prints and a wider mantel |
| Landscape | 1.16 to below 1.58 | All six prints and side-by-side clippings and laptop |
| Desktop | 1.58 to below 1.86 | Original study |
| Ultrawide | 1.86 and up | Shelves on the left and a carved walnut bookcase end on the right |

## Write a post

For the online editor, open the right bookcase and unlock [the writing room](room/README.md). Open the laptop and choose **Blog editor** to write or **Site admin** to [edit the current site and upload clip images](room/README.md#edit-the-site). The room has its own installer. The instructions below cover the local editor.

1. Pull the latest `main` on your own computer and run `npm ci` after dependency changes. For the one-click review flow, install the [GitHub CLI](https://cli.github.com/) and run `gh auth login` with GitHub.com access to HarryStevens/homepage.
2. Run `npm run write` in the repository and open `http://127.0.0.1:4174/` on that computer. Use the exact address. The editor listens only on loopback and checks the request origin. Never expose this port publicly.
3. Write the title, adjust the date and URL, and format the body. Use the image button for PNG, JPEG, GIF or WebP. Images are embedded, so compress them first. The request limit is 12 MiB including embedded data. The date is a display date. Merging publishes immediately once deployment is enabled.
4. Wait for **Draft saved**. Drafts live in the ignored `.drafts/` folder. Reopen them from the document picker. Back up that folder separately for unpublished work. **Preview** uses the same sanitizing and rendering steps as the published page.
5. Choose **Create pull request…** and confirm. This creates a new remote branch from GitHub’s `main` and submits only `posts/<slug>.json`. It leaves local Git history and unrelated changes alone. The branch is visible to anyone who can read the repository. Open the returned link, check the build and merge. Pull `main` locally before editing the published post again. The editor then lists it under **In repository**.

Alternatively, **Save to repository** writes the JSON file locally. Use it for a local preview with `npm run dev`, or commit it on your own branch and open a pull request normally. Choose one submission route per change. To change a published entry, open it from **In repository** and keep its URL. A new slug creates a separate page.

## One-time Bluehost activation

The checkout originally used `master`. Both the editor and the workflow target **main**. In GitHub, rename the default branch to `main` or set up `main` from the current default branch and make it the default. Merge the office code into it, including `.github/workflows/publish.yml`. Keep deployment disabled until the following settings are ready.

1. Back up the existing document root. Confirm the document root for harryjstevens.com in Bluehost, that `index.html` takes precedence over any old index file, and that the account supports SFTP with SSH keys and file replacement via rename. A separate staging directory is useful for a first transfer.
2. Create a dedicated deployment key on a trusted machine. For example, run `ssh-keygen -t ed25519 -f ~/.ssh/homepage_deploy -C homepage-deploy` and leave the passphrase empty for unattended Actions. Choose a new filename if it exists. Authorize the **public** .pub file through Bluehost’s SSH key manager. Restrict the account to this site if the plan allows it.
3. Obtain the server’s SSH host key and verify its fingerprint with Bluehost independently. An OpenSSH known_hosts line looks like `hostname ssh-ed25519 AAAA…`, or `[hostname]:port ssh-ed25519 AAAA…` for a nonstandard port. Use the actual algorithm and key for your server. Never trust an unverified scan. Confirm the SFTP path by signing in and running `pwd` and `ls`.
4. In GitHub **Settings → Environments**, create `production` and restrict it to `main`. Add these environment settings. Keep secrets out of chat, commits, local source files and workflow YAML.

| Setting | Kind | Value |
| --- | --- | --- |
| BLUEHOST_HOST | Variable | SFTP hostname matching the verified host key |
| BLUEHOST_USER | Variable | SSH account username |
| BLUEHOST_PORT | Variable | Optional, defaults to 22 |
| BLUEHOST_PATH | Variable | Existing document directory accessible via SFTP, e.g. public_html if confirmed. No spaces or parent traversal |
| BLUEHOST_SSH_KEY | Secret | Entire multiline private deployment key |
| BLUEHOST_KNOWN_HOSTS | Secret | Verified OpenSSH known_hosts line |

5. In **Settings → Secrets and variables → Actions → Variables** add the **repository** variable `BLUEHOST_DEPLOY_ENABLED` with value `true`. This switch is evaluated before GitHub loads the production environment. Use **Actions → Build and publish → Run workflow** on `main` for the initial upload. If testing with staging, change BLUEHOST_PATH to the verified live directory and run again.
6. Check the public site, a blog page and the archive. Protect `main` with required pull requests and the `check` job if only merges should deploy. Every push to `main` triggers the workflow. Pull requests run checks without Bluehost access.

Actions deploys the tested artifact only after checking the current head of `main`. The transfer replaces individual files via temporary names and renames the homepage last. It leaves unrelated files and retired URLs alone. After backing up, manually remove obsolete public files that must no longer be accessible, including any old raw data directories. A failed transfer can leave a mixture of versions. Inspect the log, fix the issue and rerun on the current `main`. To pause, set the repository switch to `false`. For rollback, revert the merge on `main` or restore the backup.

## Maintain and test

- The source painting in `office/assets/study.png` measures 1672 × 941. `tools/study.js` restores the woodwork and projects the skyline. `office/layouts.js` places each object using an anchor in the painting, a destination and a uniform scale. The image compositor in `tools/interiors.js`, live elements in `office/arrange.js` and light model in `office/room.js` share those placements. `tools/lighting.js` builds the daylight, lamp-off and lamp-only textures. Check the interactive outlines and the orb in the inspector after changing a placement.
- The desk uses visible records from `data/published.json` and local `img/` files. GIFs remain animated. Articles without artwork use a type-only clipping. The first visible item provides the miniature on the desk.
- `data/blog.json` holds editable blog links and listings for two archived posts. The weblog renders existing and new posts at `/blog/<slug>/`. The classic index links to the original HTML layouts at `/classic/blog/<slug>/`.
- `office/assets/alocasia.webp` is a Blender render of the plant from Harry’s [Alocasia block](https://blocks.roadtolarissa.com/HarryStevens/4efcfa44173b35ca984d7649a5d16be3), which credits [Alokaziya on Free3D](https://free3d.com/3d-model/alokaziya-377519.html). The winter skyline is a generated illustration in `office/assets/london.webp`.
- `office/gallery.js` defines the six wall prints and the positions of the globe and Julian. The build uses `tools/gallery.js` to mount the prints, wrap [Derek Hakkim’s board from the Risk block](https://blocks.roadtolarissa.com/HarryStevens/57c0fd41825c1cd1f79b6d07b6a32223) around the globe and place the brass bust directly on the desk. The board texture is stored in `office/assets/board.webp`.
- The bust uses the fifth mesh in `JulianHead_at4inches.obj` from [Julian’s Head](https://blocks.roadtolarissa.com/HarryStevens/a15fac8f9954e94fa32d243c596ab9a7). `julian.webp` is the Blender render. `julian.glb` is a simplified mesh in the same camera coordinates for the moving light and shadows.
- `data/selection.json` lists 15 full-size previews. The gallery and classic site share the 960 × 500 PNGs in `office/assets/blocks/`, named by block ID. The classic site lists every entry from `data/blocks.json` in order. Its other previews are WebP copies of the original thumbnails in `classic/blocks/`. Bar Update Pattern on Canvas had no thumbnail, so its preview is a browser capture of the original chart.
- The catalog in `data/blocks.json` records the Gist revision in each original thumbnail URL. To retrieve the source, use `https://codeload.github.com/gist/<id>/zip/<revision>`. Nine images are the original `preview.png` files. The two Math and Boxes experiments, Fun with Linear Gradients III, the Playfair chart, the clock and the traffic light shipped only 230 × 120 thumbnails. Their full-size previews are Chromium captures of the corresponding archived D3 code, framed to match the originals in `data/block-thumbnails/`. The Playfair capture uses SVG text offsets to preserve the path labels in current browsers.
- `classic/index.html` preserves the earlier site’s layout. It uses a fixed copy of the original article and blog lists in `classic/listings.json`. The build keeps the original images even when a clip changes or leaves the current site. The framed screenshot in `office/assets/old.png` is a local capture. Some original embedded media still depends on third-party hosts.
- Run `npm test` to build and check content, post safety, GitHub request construction and deployment. The local SFTP integration check runs where the OpenSSH server executable is installed.
- Run `npm run test:browser` after a build for desktop, phone and lighting checks. Set CHROME_PATH to a local Chromium or Chrome executable if auto-detection fails, or install the matching browser with `npx playwright install chromium`. The tests start their own static server on port 3131.
