# Working on Harry Stevens’ office

**Keep this guide accurate.** Before finishing, check your changes against this file.
If they make anything here false or misleading, you must correct `AGENTS.md` as part of the
same change. Include the correction in the same PR. Check paths, commands, examples and conventions.
Keep the guide short. Put setup details in the [README](README.md) or the [writing room guide](room/README.md).

## Creative direction

The homepage invites visitors into Harry’s study on a snowy London evening. They should be able
to find his work immediately and still discover something on their fifth visit.
The newspapers lead to reporting, the filing cabinet holds libraries and the cup of art
supplies lets you draw on the room.
When adding a project, ask what object Harry might keep here that would tell its story.
The Risk map wraps around the globe, and the rotating clock experiment keeps time on the mantel.

### Compose the whole room

- Start at normal viewing size. Look at what draws your eye first, where it travels next and
  how much quiet space surrounds the new object. Then zoom in to check the workmanship.
- Balance neighboring shapes, heights and colors. The square Boxes placard sits lower than the
  round globe. A small gap keeps both silhouettes distinct. The colors echo the rainbow print
  across the room. Look for these relationships before adding another decoration.
- Give each object a believable weight and resting place. Follow the angle of the supporting
  surface. Let nearer objects obscure farther ones. Put a contact shadow under the base.
  Check for floating feet, edges that barely touch and objects that seem to slide off a shelf.
- Preserve the contrast between the cool window and warm pools of light on wood, leather and brass.
  Keep a project’s distinctive colors. Use material, reflections and shadow to make it belong.
  On the Boxes placard, the wood shows through the violet pane and the raised squares shade one another.
- Keep motion quiet and purposeful. Steam rises from the cup, snow stays behind the window
  and the clocks tell local time. Respect reduced motion. Let the painting, details and labels
  appear together on arrival and when returning through the bookcase.

### Let visitors discover the links

- Keep the four public office labels legible at rest. Place **Articles** on the papers, **Blog**
  on the laptop, **Libraries** on the drawer and **Old site** on the plaque below the frame.
  Keep the secret room laptop free of visible labels and preserve its accessible name and focus outline.
- Leave smaller discoveries such as the globe and Boxes free of visible labels and tooltips.
  Give each an accessible name. Reuse the warm glow that traces the silhouette on hover and
  keyboard focus. Compare it with the globe. The outline should disappear when interaction ends.
- Use a link for navigation and a button for an action. Project links such as Boxes open in
  a new tab with `target="_blank"` and `rel="noopener"` so the visitor can return to the office.
  Make discoveries work on a direct tap without a preliminary hover.
- Keep each room composition within one viewport. On smaller screens, rearrange the furniture
  and choose which details to show. Keep the main destinations usable without panning.
  Open collections can scroll.

## Where to work

The office uses a fixed camera. With the wall lights on, visitors see a pre-rendered painting.
In orb mode, Three.js projects the artwork onto geometry so the moving light can cast shadows.
Browsers without WebGL2 use a CSS spotlight.
Keep the painting, the model and the interactive outlines aligned. A change to just one can look
fine in daylight and leave an invisible click target or a shadow from an object that is gone.

| Task                         | Start here                                                                                                                                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prepare the painting         | `office/assets/study.png` is the 1672 × 941 source. `tools/study.js` composites artwork and repairs the background. `tools/gallery.js` mounts the prints, globe artwork and bust using `office/gallery.js`.                      |
| Place furniture              | `office/layouts.js` defines the six compositions and shared transforms. `tools/interiors.js` builds the narrower rooms and extends the shelves. `office/arrange.js` positions live elements.                                     |
| Light the scene              | `tools/lighting.js` builds the daylight, lamp-off and lamp-only images. `office/room.js` models depth, `office/scene.js` sets materials and lights, and `office/shadows.js` softens orb shadows.                                 |
| Change an interaction        | `index.html` and `office/style.css` define objects and outlines. `office/app.js` handles loading, navigation, lights and touch. `office/paint.js`, `office/clock.js` and `office/atmosphere.js` handle individual effects.       |
| Update content               | `office/views.js` renders collections. `data/published.json` supplies the clippings, including the first visible article on the desk. `data/libraries.json` supplies the drawer. Preserve old `/#blocks` links to `/#libraries`. |
| Work on posts or the archive | See `office/weblog.js` and `tools/posts.js`. Posts use `posts/<slug>.json`. Keep `/classic/` independent of admin edits. Use `classic/listings.json`, its original images and all blocks from `data/blocks.json`.                      |
| Work on the private desktop  | Read [room/README.md](room/README.md). The hosted room has a separate build and deployment. Site admin, Actions and the public build share `room/collections.js`. Keep drafts, credentials and private files off the public site.     |

## Adding, moving or replacing an object

1. Trace an existing neighbor through the build and the browser. Check the source painting,
   composited layers and live elements. For example, `office/assets/boxes.webp` covers the trailing
   plant in the source painting. The alocasia by the window is a separate, interactive image.
2. Work in painting coordinates. Use the supporting furniture’s transform for the artwork, outline
   and model. For example, `boxes` and `globe` both follow `cabinet` in `office/arrange.js`.
   If replacing an object, restore the surfaces it covered. Follow grain, seams, trim and reflections.
3. For an interactive object, trace the visible shape in the SVG. `arrange.js` reads the SVG
   `viewBox` for bounds and the **last class** on `.object` for its placement key. Check pointer
   events on the path so transparent corners and foreground objects still behave correctly.
   The build generates the wall print links in `tools/build.js`.
4. In `office/room.js`, use `furnish()` to match the painted silhouette, depth and finish.
   Positive Z points toward the viewer. Model the parts that affect light, such as a projecting
   handle, a transparent pane or a metal foot. Remove obsolete shadow casters. Check `orbDepth()`
   if the light can pass through the furniture.
5. Update the relevant checks in `test/office.spec.js`. Look for object counts, destination URLs,
   sampled coordinates and responsive hit areas. Keep checks for neighboring controls.

## Run and review

Use Node.js 24, npm and Python 3 from the repository root. Run `npm ci` on a fresh checkout or
after dependency changes. Edit the sources. `tools/build.js` recreates `dist/` on every build.

- `npm run dev` serves the office at `http://localhost:3000/`. Refresh after the rebuild finishes.
  Use `BROWSER=none npm run dev` for headless work. The local bookcase opens a development keypad
  that accepts an empty password. Publishing is disabled there.
- To match the PR checks, run `WRITING_ROOM_ENABLED=true npm test` to build with the bookcase link
  and run the Node tests. Then run `npm run test:browser` against that build. Playwright starts its server
  on port 3131. Set `CHROME_PATH` if needed. Avoid simultaneous builds into the same `dist/`.
- For desktop, admin or hosted editor changes, run the [writing room tests](room/README.md#test). Keep checks independent of editable titles, URLs and collection sizes.

### Visual checks for office changes

1. Open `/review/` and select a preset for a live room. Check Phone, Portrait, Square, Landscape,
   Desktop and Ultrawide. Rotate a phone and check both sides of any affected breakpoint.
   Layouts depend on aspect ratio. The [layout table](README.md#review-the-office) lists the ranges.
2. Compare full-room screenshots and close-ups at the same size before and after. Check the lamp
   on and off, then switch off the wall lights. Move the orb left, right, above and below the object.
   Highlights should follow the light and cast shadows should change sides. Check the lamp separately
   in orb mode. Verify the CSS fallback without WebGL when changing lighting.
3. Click the artwork, tap it on a phone and activate it from the keyboard. Check the edges,
   gaps and neighboring objects. Start an orb drag on a link and verify it doesn’t open on release.
   Verify the destination and tab behavior. Some browser tests intercept external requests, so a
   passing URL assertion alone cannot tell you whether a remote page loads.

## Pull requests and deployment

Base new work on current `main` unless directed otherwise. If Harry asks for a PR to review,
leave it open and unmerged. Include the checks you ran and, for visual work, show the result
in context. Mention any viewing or testing limitations.

[Build and publish](.github/workflows/publish.yml) runs checks on pull requests. With
`BLUEHOST_DEPLOY_ENABLED=true`, a push to `main` can publish the tested site to Bluehost.
When asked to deploy, follow the merged commit through the `deploy` job and verify the changed
behavior on [the live site](https://harryjstevens.com/). The homepage uploads last.
When both deployment flags are enabled, changes to the room also trigger the separate
[Writing room](.github/workflows/room.yml) update. Check that job and the hosted keypad too.

### Temporary branches

After a pull request merges into `main`, [Delete merged branch](.github/workflows/cleanup-merged-branch.yml)
removes its source branch from this repository. It skips protected branches, forks, branches with
new commits and branches used by another open pull request. Check the result before manual cleanup.

Prefer local work or build artifacts when a task needs a one-off experiment or asset recovery.

If you create a disposable branch solely for the current task, record its name and the last commit you pushed. Once the needed output is saved and verified, clean up the local and remote copies before finishing.

- Check that the branch has no open pull request, unexpected commits, or work still needed. Keep it if any of these checks are uncertain.
- For remote deletion, use an explicit Git lease against the recorded commit so a concurrent push stops the deletion. Verify the branch is gone.
- Leave default, protected, pre-existing, and shared branches alone. Respect any request to keep a branch.
- If approval review blocks cleanup, report the branch and the reason, and request permission for that specific deletion.
