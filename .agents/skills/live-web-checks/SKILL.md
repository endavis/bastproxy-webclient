---
name: live-web-checks
description: Use when finishing a change to the web client the user can see or click, before committing it.
---

Skill: live-web-checks

Self-check before committing a change the user can see or click:

1. Did a throwaway proxy run from a core checkout (endavis/bastproxy) with a
   temporary `BASTPROXY_HOME` under this worktree's `tmp/`, its own ports and
   a test password? Never the owner's profiles or a running proxy.
2. Did you serve this branch's built client, log in through the real login
   page, and drive the change with Playwright (the integration suite once it
   exists, #101)?
3. Did you run it twice, once with the change and once without it?
4. Are the commands and the observed result in the report? No PR without them.
5. Is the live run blocked? That is an ask-first stop, not a skip.

Observed failures: endavis/bastproxy#963
