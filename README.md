# WarmPocket

**English**

On-chain gift envelopes and recurring care plans, deployed on the Gno.land testnet. Create a one-off envelope, or a growth fund / allowance / reward that unlocks monthly, quarterly, or yearly. The recipient opens a link and claims; the creator can cancel at any time and reclaim every unclaimed installment.

This project is an entry for the Gnome Tavern Hackathon. **The project name does not use a Gno prefix**, and no wording implies official endorsement.

The web app is English-first with a one-click Chinese switch (`EN / ZH`). The language choice is saved locally and can also be preselected with `?lang=zh`; shared claim links preserve this choice.

## What it does

- **One-off envelope** — attach funds, get a shareable link, the recipient claims in one tap.
- **Recurring care** — monthly / quarterly / yearly schedules with a chosen number of installments, a first-claim date, a **clock time**, and a **time zone** (local, UTC, or a named zone). Later installments unlock on the same day and time each period.
- **Directed or link-only** — leave the recipient blank so anyone holding the link can claim, or pin it to one address so only that address can.
- **Cancel and refund** — the creator can cancel at any time and receives the untouched balance back on chain.
- **Audience themes** — Family, Sweet Love, Growing Up, Team & Colleagues, Community, plus a custom theme with your own name, wording, icon, and colors.
- **A dedicated claim page** — the link recipient sees a single, calm page: a floating envelope that opens on click, a success card with confetti, and a "back to home" link. Six envelope animation styles are included (classic, neon, paper craft, luxury gold, petal dream, coin pop) and can be previewed at `web/envelope-styles.html`.
- **Bilingual, no build step** — a single zero-dependency HTML file; no framework, no bundler, no keys.

## Hackathon fit

| Judging criterion | Weight | How this project addresses it |
| --- | --- | --- |
| Technical quality | 40% | A real Gno realm that custodies funds: EOA check + `OriginSend` check + `RealmSend` payout, per-gift state, deadline enforcement, refund path, unit tests, public source and verifiable on-chain transactions |
| User appeal | 20% | Gifting is a high-frequency, share-driven scenario; one link covers friends, family, children, colleagues, and communities; the claim page is designed to be shared |
| Creativity | 20% | Extends the "red envelope" from a one-off gift into a customizable on-chain recurring care schedule with precise timing and time zones, while keeping cancel-and-refund |
| Docs & demo | 20% | README (this file), an on-chain Render page, sample transactions, verification commands, and a scripted 90-second demo |

## Deployed address

- Main site / homepage: <https://nomadlab.site>
- WarmPocket homepage (subpage): <https://nomadlab.site/warmpocket>
- Animation gallery: <https://nomadlab.site/envelope-styles>
- Direct subdomain (backup): <https://warmpocket.nomadlab.site>
- Network: Onyx / Test17 (`onyx-1`)
- RPC: `https://rpc.onyx.testnets.gno.land:443`
- Realm path: `gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen`
- On-chain page: <https://latest.testnets.gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen>
- Deployment tx hash: `622D145B88C263D6FA65A0F01178420C302BA7BC73529F6AC67F7E1140A8431D`
- Deployment height: `1655670`

Sample data (on chain):

- `welcome2026` — one-off envelope, 1 GNOT, already claimed
- `grow2026plan` — growth fund, 0.5 GNOT × 6 installments, monthly
- `gift2023` — one-off envelope, 2 GNOT, claimed by the recipient
- `plan2042` — growth fund, 5 GNOT × 6 installments, first installment claimed

## Repository layout

```text
warmpocket/
├── README.md              # English main document
├── README.zh-CN.md        # Chinese version
├── realm/
│   ├── gnomod.toml
│   ├── warmpocket.gno        # core realm (legacy path)
│   ├── warmpocket_test.gno   # unit tests
│   ├── gnomod-en.toml
│   ├── warmpocketen.gno      # the deployed realm (English render)
│   └── warmpocketen_test.gno # unit tests for the deployed package
├── web/
│   ├── index.html            # zero-dependency bilingual SPA
│   ├── envelope-styles.css   # shared envelope animation styles
│   └── envelope-styles.html  # preview page for the six animation styles
└── scripts/
    ├── deploy.mjs            # deploy the realm to the testnet
    ├── demo.mjs              # seed on-chain demo data
    ├── send-test.mjs         # send a gift to a specific address (for claim testing)
    ├── make-plan.mjs         # create a recurring plan with a chosen schedule
    ├── refresh-demo.mjs      # refresh the demo records on chain
    ├── publish-github.mjs     # upload the repository through the GitHub Contents API
    ├── push-github.sh         # git push helper for a local terminal
    └── node_modules/         # local dependencies, do not commit
```

## Realm API

| Function | Description |
| --- | --- |
| `CreateInstant(code, title, theme, recipient, amount)` | Create a single-use envelope with `amount` ugnot attached |
| `CreatePlan(code, title, theme, recipient, amount, periodMonths, installments, startUnix)` | Create a recurring plan with `amount × installments` ugnot attached |
| `Claim(code)` | Claim an envelope or one installment of a plan; rejects early claims |
| `Cancel(id)` | Creator cancels; the unclaimed balance is refunded in full |
| `GetGift(id)` / `GetByCode(code)` | Read-only queries for the web UI |
| `Count()` / `IDAt(i)` | Read-only pagination helpers |
| `Render(path)` | gnoweb text dashboard (English-first source) |

Safety constraints:

1. Every state-changing function requires `cur.Previous().IsUserCall()`, rejecting cross-contract proxy calls.
2. Incoming funds are verified via `unsafe.OriginSend().AmountOf("ugnot")`, always paired with the EOA check.
3. Payouts use `banker.NewBanker(banker.BankerTypeRealmSend, cur)` and are paid from the realm's own balance.
4. The claim code is a bearer secret; when a recipient address is set, only that address can claim.
5. Installments cannot be claimed before their due timestamp; a plan cannot be over-claimed.

## Using the web app

1. Open the live app at <https://nomadlab.site/warmpocket>. For local development only, serve `web/` from any static host — for example `python -m http.server 8777 --directory web` — then open `http://127.0.0.1:8777/index.html`.
2. Use the page over `http://` or `https://`; the live HTTPS address is recommended. Adena cannot inject into `file://` pages or into embedded preview panels — if the status panel reports "not detected" while the extension icon is visible in your browser, copy the page URL and open it in a normal browser tab. The status panel reports extension / account / network separately and offers a **Copy page URL** button for this case.
3. Without a connected wallet the app enters demo mode: full interaction, no on-chain transaction. The share dialog labels demo results explicitly so they are never mistaken for a real transfer.
4. Click **Connect Adena Wallet** (with the official Adena icon); the wallet must be switched to the Onyx testnet (`onyx-1`). Approve the connection popup when it appears.
5. Choose an audience theme, then fill in the title, message, and amount.
6. Instant gift: create and copy the link from the share dialog. A friend opens `?c=<code>` and claims.
7. Recurring care: choose monthly / quarterly / yearly, the number of installments, the first claim date, the first claim **time**, and the **time zone**. The panel below the form shows the exact unlock moment. Each installment is claimed by the recipient when due.
8. The creator can cancel and refund from **My WarmPockets** (the list shows the four most recent records first, with a **Show more** toggle).
9. Switch between **EN** and **ZH** in the top bar. The choice is remembered and included in shared links.

Read-only queries use the RPC `vm/qeval` endpoint — no wallet and no gas required:

```bash
D=$(printf '%s' 'gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocket.GetByCode("growth2026en2")' | base64 -w0)
curl -s "https://rpc.onyx.testnets.gno.land:443/abci_query?path=%22vm/qeval%22&data=%22$D%22"

curl -s "https://rpc.onyx.testnets.gno.land:443/abci_query?path=%22bank/balances/g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e%22"
```

## Local reproduction

```sh
# Install dependencies (only needed by the deployment scripts)
npm install --prefix scripts @gnolang/gno-js-client@4.0.0 @gnolang/tm2-js-client@4.0.0

# Deploy (the script reads the wallet note in the parent directory at runtime; it never prints the private key)
node scripts/deploy.mjs

# Generate sample transactions
node scripts/demo.mjs

# Optional: send a gift to a specific address, or create a scheduled plan
node scripts/send-test.mjs g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e 250000 myclaimcode
node scripts/make-plan.mjs myplancode g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e
```

To run the tests with the official toolchain:

```sh
cd realm
gno fmt ./...
gno lint ./...
gno test ./...
```

## Submission checklist

- [x] Deployed on the Gno.land testnet with the deployment link (see above)
- [x] Genuine Gno component: the `warmpocket` realm, callable and holding funds on chain
- [x] README explaining what the project does and how to use it (this file)
- [x] Short project description (below)
- [x] Public code repository — <https://github.com/Ekapetal/warmpocket> (this folder, without `node_modules` and without any wallet file)
- [x] Demo video — `demo/warmpocket-demo-metallic.mp4` (93 seconds, real testnet transactions)
- [x] Main site / homepage — <https://nomadlab.site>; WarmPocket subpage — <https://nomadlab.site/warmpocket>
- [x] Submitted to DoraHacks before **December 18, 01:00 UTC** — status: **Under Review**; build page: <https://dorahacks.io/build/53488>

**Short description**

> WarmPocket turns gifting into a scheduled, verifiable on-chain promise: send a one-off envelope, or set a monthly / quarterly / yearly care plan with a precise unlock date, time, and time zone. The recipient claims from a single clean link, the creator can cancel and refund at any time, and every step is verifiable on Gno.land.

## Demo video

**Submission video:** [`demo/warmpocket-demo-metallic.mp4`](demo/warmpocket-demo-metallic.mp4) (93 seconds, H.264, no-background metallic captions). Earlier cuts `warmpocket-demo.mp4` and `warmpocket-demo-gray-shadow.mp4` are kept for comparison.

The recorded demo walks through the whole flow on the **Gno.land testnet**,
with **real transactions** in every step (each one has a verifiable tx hash):

| Time | Scene |
| --- | --- |
| 0–4s | The on-chain render page — the gift count and sample envelopes |
| 4–11s | The web app home: *Put your heart into an envelope that keeps time* |
| 11–21s | The wallet connects to the Onyx testnet (`onyx-1`) |
| 21–30s | Pick the "Growing Up" theme and set a monthly schedule, 6 installments, a first-claim date and a time zone |
| 30–37s | Create the plan — one signed transaction, funds escrowed on chain — and the share dialog appears with the link |
| 37–44s | A second transaction: a recurring plan is created and confirmed |
| 44–51s | The recipient opens the claim link: a dedicated page with a floating envelope |
| 51–60s | The envelope opens — the success card and confetti |
| 60–69s | A plan installment is claimed; the status reads **Paid 1/6** |
| 69–77s | *My WarmPockets*: every record with its progress and next unlock time |
| 77–85s | The six envelope animation styles |
| 85–94s | The bilingual interface — English first, one-click Chinese |

Every number on screen is real. The plan in the video escrowed 5 GNOT × 6
installments, one installment was claimed, and the remaining balance stayed in
the realm.

To record it yourself:

```sh
# 1. Serve the web app
python -m http.server 8777 --directory web

# 2. Start the local wallet bridge (signs and broadcasts real transactions)
node scripts/wallet-bridge.mjs

# 3. Record
npm install --prefix scripts playwright-core
node scripts/record-demo.mjs --out demo
```

`scripts/cut-demo.py` trims the raw take down to the final cut.

## Known limitations

- The Gno chain cannot push scheduled transfers. Recurring plans use a pull model: the recipient triggers each claim after it is due. Funds remain in the realm until claimed or canceled.
- The project is deployed on a testnet, which may be reset. Re-check the deployment link before final submission.
- Gno realms cannot be patched in place (`PkgExistError`), so the live realm is published under a fresh package path (`warmpocketen`) whose render page is English-first. The web UI stays fully bilingual.
- The web app requires the Adena browser extension. Demo mode is available without a wallet but creates no on-chain transactions.
- Testnet gas costs are not negligible: a single claim costs roughly 0.25 GNOT, so use larger amounts (5 GNOT or more) when recording, otherwise the net received looks near zero.

## Privacy & security

The repository must not contain `Adena wallet *.txt`, `node_modules`, mnemonics, or private keys. If the wallet note has ever been shared externally, consider rotating the wallet after the event.
