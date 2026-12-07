<!-- Temporary backup branch of payload-shop: the database and media that are not in the code branch. -->
# payload-shop — backup of data (temporary)

Not code. A copy of what git ignores in the main branch, kept here until the shop moves to hosting.
**Delete this branch before going live** (`git push origin --delete backup-data`).

- `db/payload-shop.db` — the SQLite database (VACUUM INTO copy); put it back as `payload-shop.db` in the project root.
- `public/media` — uploaded files (the Media collection); back to `public/media`.
- `data/*` — product photos, blog photos, demo videos, client demo DBs, removed photos, the Shopify export,
  prices before the CHOICE update; back to `data/`.

Keys are not here (they live in `.env`, never committed).
