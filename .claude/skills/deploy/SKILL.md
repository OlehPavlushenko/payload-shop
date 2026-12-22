---
name: deploy
description: Deploy main-new (or a sha / tag) to the demo VPS bioharmony.com.ua. Only when the user asked to deploy («го пуш і деплой», /deploy).
argument-hint: "[sha-or-tag]"
---

<!-- Deploy runbook for the demo VPS: deploy/update.sh (+ fetch-build.sh, CI artifact) run as shop, restart as root. -->

# /deploy

Never without the user's word in this conversation. Push first (`git push origin main-new`) if the commits aren't on
GitHub. VPS: root@173.242.56.171, app /srv/shop, service `shop` (shop has no sudo).

1. Start (one root command, detached, so the swap and the restart happen together):

```
ssh root@173.242.56.171 'cd /srv/shop && rm -f /root/shop-update.done; sudo -u shop git fetch -q origin main-new && sha=$(sudo -u shop git rev-parse origin/main-new) && sudo -u shop git show $sha:deploy/update.sh > /root/update-run.sh && install -o shop -m 644 /root/update-run.sh /srv/shop/data/update-run.sh && nohup bash -c "start=\$(date +%s); (sudo -u shop env RESTART=: APP_DIR=/srv/shop bash /srv/shop/data/update-run.sh $sha && systemctl stop shop && rm -rf /srv/shop/.next/server/route-cache && systemctl start shop); echo EXIT=\$? \$((\$(date +%s)-start))s > /root/shop-update.done" > /root/shop-update.log 2>&1 < /dev/null & disown; echo started $sha'
```
   For a sha / tag replace `origin/main-new` with it. Run with run_in_background (ssh may keep the tool busy).
2. Wait for `/root/shop-update.done` (`cat` it; `tail /root/shop-update.log` while running). EXIT=0 expected (90–160 s).
3. Clean up and check:
```
ssh root@173.242.56.171 'rm -f /srv/shop/data/update-run.sh /root/update-run.sh; timeout 90 bash -c "until [ \$(curl -s -o /dev/null -w %{http_code} https://bioharmony.com.ua/) = 200 ]; do sleep 2; done"; for p in / /shop /admin/login /checkout; do curl -s -o /dev/null -w "$p %{http_code}\n" https://bioharmony.com.ua$p; done; journalctl -u shop --since "-4 min" | grep -ci error; cd /srv/shop && sudo -u shop timeout 300 node scripts/warm.mjs https://bioharmony.com.ua 2>&1 | tail -1'
```
4. Report: EXIT and time, page codes, error lines, warm result. Schema change → also `pnpm migrate:status` there.

## Gotchas

- After the swap the OLD process serves NEW files with errors until the restart — so stop + start sit in the same
  root command; never poll and restart later.
- 502 in the first seconds after the restart = the shop is still starting (2026-12-22): step 3 waits for a 200 before
  it checks and warms; a warm run against a 502 does nothing («1 failed»), run it again.
- Never warm before the restart: old pages land in the new route-cache and are served as HIT.
- «Invalid Server Actions request» / «Server Reference ID did not match» right after = browser tabs on the old build.
- /tmp/update-run.sh is not writable (old file) — the script goes through /root and data/.
- /api/health and /next/health are 404 — normal; update.sh checks HEALTH_URL itself.
- `git rev-parse` as root says «dubious ownership» — use `sudo -u shop git …`.
- CI (build.yml) now runs `pnpm lint` first: a red lint means no artifact, update.sh falls back to a full build (slower).
- Never print /etc/shop/github-token or .env values.
