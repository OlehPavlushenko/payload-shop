# Legal pages of a shop

Templates of the public offer and the privacy policy (Ukrainian, for buyers) and how to put them into a shop.

1. Write `data/legal.json` (git-ignored; the example is printed when the file is missing).
2. `PAYLOAD_PUSH=false pnpm payload run scripts/legal-pages.ts` — saves both pages as DRAFTS; the published ones stay.
3. The owner (better: with a lawyer) reads them in the admin and presses «Опублікувати».

The templates are not legal advice. Before use drop what the shop has off (SMS, AI, ad pixels, gift certificates, Google sign-in).

## The law they follow (checked by web search 2026-12-22, not by a lawyer)

- Consumers: Law 1023-XII is in force (14 days for distance contracts). The new Law 3153-IX and the new list of goods that
  can't be returned (resolution 1243 of 2024) start when martial law ends — rewrite section 7 of the offer then.
- Goods that can't be returned today: resolution 172 of 1994 (food, perfumes and cosmetics). Sources don't name dietary
  supplements directly: ask the lawyer.
- Personal data: Law 2297-VI. Bill 8153 waits for the second reading — check before each launch.
- E-commerce: Law 675-VIII, art. 7 (what the seller must show) and 11 (how the contract is made).
