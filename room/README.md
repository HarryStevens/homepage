# The secret room

The office and the editor are separate builds. The public artifact never includes the PHP service, login configuration, or drafts. The local Node editor still works independently.

Run `npm run dev` and open `http://localhost:3000/`. Open the right bookcase and press **Unlock**. The development keypad accepts any password, including an empty one. The laptop lets you save local drafts and preview posts. Publishing, creating pull requests and saving to the repository are disabled in `npm run dev`.

On the hosted site, open the bookcase on the right of the office. Type, paste or autofill the existing password in the keypad display. You can also enter digits with the keys, use Backspace to correct a digit or press C to clear the field. Unlock opens the room. Select **Blog editor** on the laptop to write. **← Secret room** saves pending edits before leaving the editor. Use **Lock & exit** in the room to end the session and return to the office.

## Install on Bluehost

1. Create `write.harryjstevens.com` with its own document root at `~/writing-room/public`. The private sibling directory **must be outside every domain's web root**. If Bluehost forces subdomains under public_html, stop and adapt the storage path before installing. Use a valid certificate and force HTTPS on this subdomain. Select PHP 8.3 or newer with sessions and cURL for this subdomain alone. Leave the main site's PHP setting alone until boxes is tested.
2. A separate hostname isolates browser sessions. Other PHP apps running under the same Unix account can still access private files. Keep those apps patched. Anyone who controls this account could read drafts and forge a queued post. The editor never needs a GitHub credential.
3. In cPanel Terminal run `mkdir -p ~/writing-room/private && chmod 700 ~/writing-room/private`. Confirm that the public folder exists. On the Mac, from the reviewed branch, run `npm ci && npm run room`. Upload only these files from the repository root. Substitute the verified SSH username and hostname.

```sh
sftp -i ~/.ssh/homepage_deploy -o BatchMode=yes -o StrictHostKeyChecking=yes -b - USER@HOST <<'SFTP'
cd writing-room
put .room/private/keypad.html private/keypad.html
put .room/private/inside.html private/inside.html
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
3. The workflow validates and sanitizes each post and uses the job's temporary GitHub token to write only `posts/<slug>.json` on main. Branch rules must allow that write. It explicitly dispatches **Build and publish** because a push with that token does not start push workflows. Check both runs. Submission makes the post public on GitHub even if deployment fails. Fix the build and rerun it or revert the commit. A retry after an interrupted submission can repeat the build without duplicating the commit.

Drafts stay private until publication. Back them up separately. Existing posts created through this system can be opened by slug. An update requires the same URL and current GitHub file version. Older static blog pages are left untouched. Use small embedded images and stay under both the PHP request limit and 12 MiB.

## Room artwork

The generated door illustration also appears behind the swinging bookcase. The phone, square and wide interior paintings live outside the web root. PHP serves the selected painting only during an authenticated session. In `room/room.css`, the scene dimensions and each object's position and size are in pixels of the corresponding source painting. The laptop outlines in `room/inside.html` also define the click targets. Check all three compositions when moving the laptop or adding objects. Include new assets in `tools/room-assets.js` for both building and installing the room.

## Test

Run `npm run room && node tools/test-room.js` with PHP 8.3+, Chrome and Node 24. This uses a disposable private folder, local PHP server and simulated queue receipts. Run `WRITING_ROOM_ENABLED=true npm test && npm run test:browser` for mocked GitHub writes and the enabled door. Production defaults to a decorative bookshelf.
