# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/745608376a-ui/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/745608376a-ui/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed DefiLlama snapshot of 758 protocols, finds the ones whose token does not exist yet — and that are not a wrapped, staked or bridged product of a token that already trades — and ranks all 198 of them by what their launch would be worth. The base multiple is measured from the snapshot itself: each category's median market-cap/TVL across its traded protocols, winsorized at 2.5x, shrunk toward the global median by peer count, then adjusted for 7-day TVL growth and for how long the protocol has run with no token. The dashboard shows the ranked board, a detail view per protocol with the model's arithmetic line by line and its traded peers, a concrete farm plan with costs and times for every row, the live-token set it set aside, and a method page with a live sandbox for the model's constants.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /input/snapshot.json
```

Reads the sealed snapshot (in the grader, `/input/snapshot.json`; outside it, pass `--input <snapshot.json>`), and writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`. Node 22.18 or later, standard library only. Open `out/dashboard/index.html` to read the radar.

---

<sub>Entered on [make.fun](https://make.fun/?ref=bq29gmdz&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
