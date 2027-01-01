# The writing room

The office and the editor are separate builds. The public artifact never includes the PHP service, login configuration, or drafts. The local Node editor still works independently.

## Install on Bluehost

1. Create `write.harryjstevens.com` with its own document root at `~/writing-room/public`. The private sibling directory **must be outside every domain's web root**. If Bluehost forces subdomains under public_html, stop and adapt the storage path before installing. Use a valid certificate and force HTTPS on this subdomain. Select PHP 8.3 or newer with sessions and cURL for this subdomain alone. Leave the main site's PHP setting alone until boxes is tested.
2. A separate hostname isolates browser sessions. Other PHP apps running under the same Unix account can still access private files. Before supplying a token, review those apps, particularly legacy uploads, or use an isolated hosting account for this service.
3. In cPanel Terminal run `mkdir -p ~/writing-room/private && chmod 700 ~/writing-room/private`. Confirm that the public folder exists. On the Mac, from the reviewed branch, run `npm ci && npm run room`. Upload only these files from the repository root. Substitute the verified SSH username and hostname.

```sh
sftp -i ~/.ssh/homepage_deploy -o BatchMode=yes -o StrictHostKeyChecking=yes -b - USER@HOST <<'SFTP'
cd writing-room
put .room/private/editor.html private/editor.html
put .room/private/setup.php private/setup.php
put .room/public/* public/
SFTP
```

4. In cPanel Terminal run `/opt/cpanel/ea-php83/root/usr/bin/php ~/writing-room/private/setup.php` or use the host's PHP 8.3+ CLI equivalent. Set a unique password and initially leave the token empty. Nothing is echoed. Config, drafts and server-side sessions stay in private. The login limit is eight failures per ten minutes across this single-author room. Sessions expire after two hours of inactivity.
5. Open https://write.harryjstevens.com/ in a private window. Test login, typing, saving, reloading, preview and locking. Check that the config cannot be downloaded. The editor is disabled on unexpected hosts and HTTP. Never put credentials in the repo, screenshots or chat.
6. To enable publishing, create an expiring fine-grained GitHub token limited to HarryStevens/homepage with Contents read/write only (plus mandatory metadata). This permission covers the entire repository's contents. Rerun setup with the password and token entered interactively. Rotate or revoke the token in GitHub settings. Rerunning setup resets the password and invalidates existing sessions without deleting drafts.
7. Merge the tested changes with BLUEHOST_DEPLOY_ENABLED unset. Set the repository Actions variable WRITING_ROOM_ENABLED to true when the editor is ready. At launch set BLUEHOST_DEPLOY_ENABLED to true and run Build and publish on main. Verify the site and the bookshelf before publishing a real post. The editor is updated separately by repeating the build and upload in step 3.

## Publishing

Only click Publish when ready for public disclosure. Confirming writes one post JSON file directly to main, immediately visible on GitHub. Branch rules must allow this account to commit. GitHub Actions builds, sanitizes, tests and deploys the site. A successful commit does not guarantee deployment. Check the linked commit and Actions run. A failed build leaves the post on GitHub. Correct the post or revert its commit. Never enter secrets in a post.

Drafts stay private until publication. Back them up separately. Existing posts created through this system can be opened by slug. An update requires the same URL and current GitHub file version. Older static blog pages are left untouched. Use small embedded images and stay under both the PHP request limit and 12 MiB.

## Test

Run `npm run room && node tools/test-room.js` with PHP 8.3+, Chrome and Node 24. This uses a disposable private folder, local PHP server and simulated GitHub writes. Run `WRITING_ROOM_ENABLED=true npm test && npm run test:browser` for the enabled door. Production defaults to a decorative bookshelf.
