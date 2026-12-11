// Token Radar model, version radar-2: one snapshot of the protocol universe in, one ranked board out.
//
// What changed from the house starter's radar-1, and why:
//
// 1. Coverage. The board is every protocol in the snapshot that passes the watchlist's own test —
//    no token recorded, and not a wrapped, staked or bridged product of one that trades — at any
//    TVL, not only above the $50M floor and not only a top-160-by-TVL cut. The starter's cut let
//    39 wrapped/staked/bridge products onto its board (they are products of tokens that already
//    trade, not launches still to come) and dropped clean pre-token protocols below its cut.
//    This board holds the full watchlist plus every other protocol that passes the same test:
//    fewer rows than the starter's, and every one of them defensible.
//
// 2. The base multiple is measured, not asserted. radar-1 multiplied every protocol's TVL by a
//    flat 0.25. radar-2 reads what the market itself pays for a dollar of TVL in each category:
//    for every category it takes the median market-cap/TVL ratio of the snapshot's own traded
//    protocols in that category — each peer's ratio first capped at 2.5x, so one freak peer (a
//    token trading at 400x its protocol's TVL) cannot set a category's price — shrinks the
//    median toward the global median by the peer count
//    (multiple = (n x category median + 6 x global median) / (n + 6)), and clamps the result to
//    [0.05, 1.25]. No protocol name is special-cased anywhere: the same function scores every
//    row, and the dashboard shows each row's peers.
//
// 3. The rest of the house shape is kept, because it is the shape the bounty asks for: implied
//    value follows from TVL, the seven-day growth and how long the protocol has run with no
//    token.
//
//   implied = max(1, round(tvl_usd x base_multiple x growth_multiplier x maturity_multiplier))
//   growth   = clamp(change_7d, -50, +100) per cent;  growth_multiplier   = 1 + growth/100 x 0.45
//   maturity = 0.6 + min(age_days, 1095)/1095 x 0.4   (age unknown: 365 days)
//
// Farm plans are derived per protocol from its own record (category, chains, TVL, age): the
// route chain is the cheapest chain the protocol runs on, gas is priced for that chain, the
// capital tier follows its TVL, and the actions follow its category. No hand-written name lists.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  /** Peers a category median is shrunk toward the global median with (empirical-Bayes style). */
  shrink_k: number;
  /** One peer's market-cap/TVL is never read as more than this, however wild the peer is. */
  ratio_cap: number;
  /** The base multiple never leaves this band, however wild a category's peers are. */
  multiple_floor: number;
  multiple_cap: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  shrink_k: 6,
  ratio_cap: 2.5,
  multiple_floor: 0.05,
  multiple_cap: 1.25,
  growth_weight: 0.45,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 36;

/** One category's traded peers: their median market-cap/TVL and the strongest of them by market cap. */
export interface PeerStats {
  median: number;
  n: number;
  top: { name: string; mcap_usd: number; tvl_usd: number; ratio: number }[];
}

/** Everything the peer measurement found in the snapshot. */
export interface PeerTable {
  global_median: number;
  global_n: number;
  by_category: Record<string, PeerStats>;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    category_median: number | null;
    peer_count: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's view of one row: the board row's figures, its farm plan and its watchlist flag. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  watchlist: boolean;
  implied_value_usd: number;
  base_multiple: number;
  category_median: number | null;
  peer_count: number;
  growth_multiplier: number;
  maturity_multiplier: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  ratio: number | null;
  change_7d: number | null;
}

/** How the snapshot's 758 protocols divide, as the dashboard's method view states it. */
export interface SnapshotStats {
  scanned: number;
  pre_token: number;
  products_set_aside: number;
  live_set_aside: number;
}

/** Everything the dashboard needs: the board, the live set, the peers and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  peers: PeerTable;
  stats: SnapshotStats;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Measure what the market pays for a dollar of TVL, from the snapshot's own traded protocols.
 * Exchange tokens are left out: an exchange's market cap is not a protocol launch comparable.
 */
export function measurePeers(snapshot: Snapshot, model: ModelConstants = MODEL): PeerTable {
  const ratiosByCategory = new Map<string, number[]>();
  const peersByCategory = new Map<string, { name: string; mcap_usd: number; tvl_usd: number; ratio: number }[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    if (p.category === 'CEX') continue;
    const ratio = Math.min(p.mcap_usd / p.tvl_usd, model.ratio_cap);
    all.push(ratio);
    if (p.category !== null) {
      const list = ratiosByCategory.get(p.category) ?? [];
      list.push(ratio);
      ratiosByCategory.set(p.category, list);
      const peers = peersByCategory.get(p.category) ?? [];
      peers.push({ name: p.name, mcap_usd: p.mcap_usd, tvl_usd: p.tvl_usd, ratio: round4(ratio) });
      peersByCategory.set(p.category, peers);
    }
  }
  const by_category: Record<string, PeerStats> = {};
  for (const [category, ratios] of ratiosByCategory) {
    const top = (peersByCategory.get(category) ?? []).sort((a, b) => b.mcap_usd - a.mcap_usd).slice(0, 4);
    by_category[category] = { median: round4(median(ratios)), n: ratios.length, top };
  }
  return { global_median: round4(median(all)), global_n: all.length, by_category };
}

/** The base multiple one protocol gets: its category's shrunk median, clamped to the model's band. */
export function baseMultiple(p: SnapshotProtocol, peers: PeerTable, model: ModelConstants): { multiple: number; categoryMedian: number | null; peerCount: number } {
  const stats = p.category !== null ? peers.by_category[p.category] : undefined;
  const n = stats?.n ?? 0;
  const raw = n > 0 ? (n * stats!.median + model.shrink_k * peers.global_median) / (n + model.shrink_k) : peers.global_median;
  const multiple = Math.min(model.multiple_cap, Math.max(model.multiple_floor, raw));
  return { multiple: round4(multiple), categoryMedian: stats?.median ?? null, peerCount: n };
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  peers: PeerTable,
): { implied: number; multiple: number; categoryMedian: number | null; peerCount: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const { multiple, categoryMedian, peerCount } = baseMultiple(protocol, peers, model);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple * growthMult * maturityMult));
  return { implied, multiple, categoryMedian, peerCount, growthPct, growthMult, maturityMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a product of another protocol, or an exchange: never a launch of their own. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Names that begin with an exchange's name are that exchange's product, not a protocol. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is a wrapped, staked or bridged product of one that trades, or an exchange
 * surface: the watchlist's own product test, rebuilt from the fields the snapshot carries
 * (DefiLlama's parentProtocol is not one of them, so the category and the name carry the test).
 */
export function isProduct(p: SnapshotProtocol): boolean {
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return true;
  const words = p.name.toLowerCase().split(/[^a-z]+/);
  if (words.includes('wrapped') || words.includes('staked') || words.includes('staking')) return true;
  return EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e));
}

/** Whether the board may rank a protocol: pre-token, not a product, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !isProduct(p) && !VERSIONED.test(p.name);
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; peers: PeerTable } {
  const peers = measurePeers(snapshot, model);
  const watchlist = new Set(snapshot.watchlist);
  // The watchlist is the floor: every slug on it is ranked. Below the floor the same test the
  // house states for the watchlist decides: pre-token and not a product of a traded token.
  const chosen = snapshot.protocols.filter((p) => watchlist.has(p.slug) || isRankable(p));
  const scored = chosen.map((p) => ({ p, ...impliedValue(p, snapshot.as_of, model, peers) }));
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    watchlist: watchlist.has(s.p.slug),
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: s.multiple,
      category_median: s.categoryMedian,
      peer_count: s.peerCount,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
  return { board, peers };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** Chains where a transaction costs cents, chains where it costs a coffee, and Ethereum. */
const CHEAP_CHAINS = new Set(['Solana', 'Base', 'Arbitrum', 'Optimism', 'Polygon', 'Avalanche', 'BSC', 'zkSync Era', 'Linea', 'Scroll', 'Mantle', 'Blast', 'Mode', 'Sonic', 'Berachain', 'Monad', 'HyperEVM', 'Starknet', 'Near', 'Sui', 'Aptos', 'Tron', 'Fantom', 'Cronos', 'Celo', 'Moonbeam', 'Gnosis', 'Fuse']);

/** What one transaction costs on a chain, in words a farmer can budget with. */
function gasFor(chain: string): string {
  if (chain === 'Ethereum') return 'about $10 to $25 of gas on Ethereum';
  if (CHEAP_CHAINS.has(chain)) return `under $1 of gas on ${chain}`;
  return `about $2 to $6 of gas on ${chain}`;
}

/** The cheapest chain the protocol runs on: where a farmer should route the position. */
function routeChain(p: SnapshotProtocol): string {
  for (const c of p.chains) if (CHEAP_CHAINS.has(c)) return c;
  return p.chains[0] ?? 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's two actions: the position to open, then the second action that deepens it. */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): [string, string] {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return [
      `Supply $${capital} of USDC to ${name} on ${chain} and leave the deposit earning; do not borrow against more than 40% of it.`,
      `Borrow a small amount against the deposit once, repay it within the week, and keep the supply side open: lenders count sustained supply, not one deposit.`,
    ];
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('option')) {
    return [
      `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position (long and short of similar size) so the account trades without directional risk.`,
      `Close and reopen a small position each week to build genuine trading volume, and keep total fees under $10 a month.`,
    ];
  }
  if (c.includes('dex') || c.includes('swap')) {
    return [
      `Swap $${capital} of USDC into the pool's main pair on ${name} (${chain}) and add it as liquidity in the active range.`,
      `Make two or three small swaps a week through the same pool and rebalance the position when it drifts out of range.`,
    ];
  }
  if (c.includes('prediction')) {
    return [
      `Fund $${capital} on ${name} and take a position in two or three liquid markets you can actually judge.`,
      `Trade a small amount each week as markets resolve, and keep a record of every position and its outcome.`,
    ];
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield')) {
    return [
      `Deposit $${capital} into a ${name} vault or curated market on ${chain} and keep the vault shares in the same wallet.`,
      `Split a second, smaller deposit into a different ${name} vault after two weeks, so the account shows more than one position.`,
    ];
  }
  if (c.includes('bridge')) {
    return [
      `Bridge $${capital} of USDC to ${chain} through ${name}, then bridge a smaller amount back a week later: both directions count.`,
      `Use the bridged funds in one app on ${chain} instead of withdrawing at once, so the trip ends in real activity.`,
    ];
  }
  if (c.includes('rwa')) {
    return [
      `Complete ${name}'s onboarding or KYC if it asks for one, then mint $${capital} of its yield asset on ${chain} and hold it.`,
      `Hold the asset through at least one full yield period and claim the yield from the protocol's own page when it lands.`,
    ];
  }
  if (c.includes('stable')) {
    return [
      `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}, keeping the collateral position open.`,
      `Provide a smaller amount of the stable asset to its main liquidity pool so the account both mints and supplies.`,
    ];
  }
  if (c.includes('insurance')) {
    return [
      `Buy $${capital} of cover from ${name} on ${chain} for a position you actually hold, and keep the policy to expiry.`,
      `Stake a smaller amount into the cover pool as well, if the protocol offers one, and keep it through the lock.`,
    ];
  }
  if (c.includes('privacy')) {
    return [
      `Deposit $${capital} into ${name} on ${chain} from the farm wallet, in one ordinary-sized deposit.`,
      `Make one shielded transfer between your own two wallets a week later; never mix the farm wallet with unrelated funds.`,
    ];
  }
  if (c.includes('staking') || c.includes('restak')) {
    return [
      `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the receipt token in the same wallet.`,
      `Claim and restake the rewards once a month rather than selling them, so the position compounds on record.`,
    ];
  }
  return [
    `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    `Repeat a smaller deposit or an in-app action after two weeks, so the account shows a pattern of use, not one visit.`,
  ];
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = routeChain(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const [first, second] = actionsFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm ${p.name} with, keep its seed phrase offline, and fund it on ${chain}, the cheapest chain ${p.name} runs on.`,
      cost: 'nothing to create, and one exchange withdrawal fee to fund',
      time: '10 minutes',
    },
    {
      text: first,
      cost: `$${capital} of capital and ${gasFor(chain)}`,
      time: '15 minutes to set up',
    },
    {
      text: second,
      cost: 'about $2 of gas a week at most',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity appears in more than one snapshot, and check it weekly: if ${p.name}'s TVL falls by a third, or its team goes silent, withdraw rather than add.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open ${p.name}'s own points or rewards page and claim only from the link it publishes there; a claim site that asks for a fee or your seed phrase is a scam.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log as you go, so the position can be repeated, proven or unwound later.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      ratio: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
      change_7d: p.change_7d,
    }));
}

/** A board row's form for data.js: the same figures board.json carries; the page derives the farm plan itself. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    watchlist: row.watchlist,
    implied_value_usd: row.implied_value_usd,
    base_multiple: row.model.base_multiple,
    category_median: row.model.category_median,
    peer_count: row.model.peer_count,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const { board, peers } = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const preToken = snapshot.protocols.filter(isPreToken);
  const stats: SnapshotStats = {
    scanned: snapshot.protocols.length,
    pre_token: preToken.length,
    products_set_aside: preToken.filter((p) => !watchlist.has(p.slug) && !isRankable(p)).length,
    live_set_aside: snapshot.protocols.length - preToken.length,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    peers,
    stats,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((r) => !r.watchlist).length,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, size, ranks, order, values, farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows: the gate takes 100 to 4000`;
  const slugs = new Set(board.map((r) => r.slug));
  if (slugs.size !== board.length) return 'the board names a slug twice';
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  for (const r of board) if (!known.has(r.slug)) return `the board names ${r.slug}, which the snapshot does not`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
