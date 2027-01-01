# Temporary branches

Prefer local work or build artifacts when a task needs a one-off experiment or asset recovery.

If you create a disposable branch solely for the current task, record its name and the last commit you pushed. Once the needed output is saved and verified, clean up the local and remote copies before finishing.

- Check that the branch has no open pull request, unexpected commits, or work still needed. Keep it if any of these checks are uncertain.
- For remote deletion, use an explicit Git lease against the recorded commit so a concurrent push stops the deletion. Verify the branch is gone.
- Leave default, protected, pre-existing, and shared branches alone. Respect any request to keep a branch.
- If approval review blocks cleanup, report the branch and the reason, and request permission for that specific deletion.
