// Token Radar's dashboard (model radar-2). It reads window.RADAR (written beside dashboard/ by
// main.ts from the same board board.json carries) and renders the ranked board, a per-protocol
// detail view with the model's own arithmetic and a farm plan the page derives from the
// protocol's record with the same derivation main.ts writes to board.json, the live-token set
// the board sets aside, and a method page that states the model and lets a reader stress it in
// a sandbox. No network: every figure on the page is computed here, from data.js alone.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var M = DATA.model;
  var app = document.getElementById('board');
  app.setAttribute('aria-busy', 'false');

  var state = {
    tab: 'board', q: '', category: 'all', chain: 'all', wlOnly: false,
    sort: 'implied', dir: -1, selected: null,
    gw: M.growth_weight, scale: 1,
  };

  /* ---------- formatting ---------- */
  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return n === null || n === undefined ? 'n/a' : n.toFixed(3).replace(/0$/, '') + 'x'; }

  /* ---------- the model, recomputed in the page ----------
     The same arithmetic as lib/model.ts, in the same order, so at the model's own constants the
     page's number is board.json's number, digit for digit. The sandbox varies two constants. */
  function growthMult(row, gw) {
    var g = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    g = Math.min(M.growth_cap, Math.max(M.growth_floor, g));
    return 1 + (g / 100) * gw;
  }
  function maturityMult(row) {
    var age = row.age_days === null || row.age_days === undefined ? M.unknown_age_days : row.age_days;
    return M.maturity_floor + (Math.min(Math.max(age, 0), M.maturity_days) / M.maturity_days) * M.maturity_range;
  }
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * (row.base_multiple * state.scale) * growthMult(row, state.gw) * maturityMult(row)));
  }
  function sandboxOn() { return state.gw !== M.growth_weight || state.scale !== 1; }

  /* ---------- tiny DOM helper ---------- */
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  /* ---------- derived views of the data ---------- */
  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = 1; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = 1; }); });
    return Object.keys(seen).sort();
  }
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.wlOnly && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function sortedRows(rows) {
    var key = state.sort, dir = state.dir;
    var val = function (r) {
      if (key === 'implied') return impliedOf(r);
      if (key === 'tvl') return r.tvl_usd;
      if (key === 'change') return r.change_7d === null ? -Infinity : r.change_7d;
      if (key === 'age') return r.age_days === null ? -1 : r.age_days;
      if (key === 'mult') return r.base_multiple;
      return r.rank;
    };
    return rows.slice().sort(function (a, b) {
      var d = val(a) - val(b);
      if (d !== 0) return d * dir;
      return a.slug < b.slug ? -1 : 1;
    });
  }
  function signals(row) {
    var out = [];
    out.push(row.watchlist ? 'On the house watchlist' : 'Below the $50M floor: an early find');
    if (row.age_days !== null && row.age_days >= 365) out.push('Tokenless for ' + (row.age_days / 365).toFixed(1) + ' years');
    if (row.age_days !== null && row.age_days < 180) out.push('Tracked for under 6 months: young, check the team twice');
    if (row.change_7d !== null && row.change_7d >= 20) out.push('TVL up ' + row.change_7d.toFixed(1) + '% in 7 days');
    if (row.change_7d !== null && row.change_7d <= -20) out.push('TVL down ' + Math.abs(row.change_7d).toFixed(1) + '% in 7 days: cooling');
    if (row.tvl_usd >= 1e9) out.push('TVL above $1B');
    if (row.chains.length >= 8) out.push('Live on ' + row.chains.length + ' chains');
    if (row.peer_count === 0) out.push('No traded peers in its category: priced off the global median');
    return out;
  }
  /* ---------- the farm plan, derived in the page ----------
     The same derivation lib/model.ts writes to board.json, from the same record: the route
     chain is the cheapest chain the protocol runs on, gas is priced for that chain, the
     capital tier follows its TVL, the actions follow its category. */
  var CHEAP = {};
  ['Solana', 'Base', 'Arbitrum', 'Optimism', 'Polygon', 'Avalanche', 'BSC', 'zkSync Era', 'Linea', 'Scroll', 'Mantle', 'Blast', 'Mode', 'Sonic', 'Berachain', 'Monad', 'HyperEVM', 'Starknet', 'Near', 'Sui', 'Aptos', 'Tron', 'Fantom', 'Cronos', 'Celo', 'Moonbeam', 'Gnosis', 'Fuse'].forEach(function (c) { CHEAP[c] = 1; });
  function gasFor(chain) {
    if (chain === 'Ethereum') return 'about $10 to $25 of gas on Ethereum';
    if (CHEAP[chain]) return 'under $1 of gas on ' + chain;
    return 'about $2 to $6 of gas on ' + chain;
  }
  function routeChain(p) {
    for (var i = 0; i < p.chains.length; i++) if (CHEAP[p.chains[i]]) return p.chains[i];
    return p.chains.length ? p.chains[0] : 'its main chain';
  }
  function capitalFor(p) {
    if (p.tvl_usd >= 5000000000) return 250;
    if (p.tvl_usd >= 1000000000) return 150;
    if (p.tvl_usd >= 100000000) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionsFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return [
      'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and leave the deposit earning; do not borrow against more than 40% of it.',
      'Borrow a small amount against the deposit once, repay it within the week, and keep the supply side open: lenders count sustained supply, not one deposit.'];
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('option') >= 0) return [
      'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged position (long and short of similar size) so the account trades without directional risk.',
      'Close and reopen a small position each week to build genuine trading volume, and keep total fees under $10 a month.'];
    if (c.indexOf('dex') >= 0 || c.indexOf('swap') >= 0) return [
      "Swap $" + capital + " of USDC into the pool's main pair on " + name + ' (' + chain + ') and add it as liquidity in the active range.',
      'Make two or three small swaps a week through the same pool and rebalance the position when it drifts out of range.'];
    if (c.indexOf('prediction') >= 0) return [
      'Fund $' + capital + ' on ' + name + ' and take a position in two or three liquid markets you can actually judge.',
      'Trade a small amount each week as markets resolve, and keep a record of every position and its outcome.'];
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('yield') >= 0) return [
      'Deposit $' + capital + ' into a ' + name + ' vault or curated market on ' + chain + ' and keep the vault shares in the same wallet.',
      'Split a second, smaller deposit into a different ' + name + ' vault after two weeks, so the account shows more than one position.'];
    if (c.indexOf('bridge') >= 0) return [
      'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ', then bridge a smaller amount back a week later: both directions count.',
      'Use the bridged funds in one app on ' + chain + ' instead of withdrawing at once, so the trip ends in real activity.'];
    if (c.indexOf('rwa') >= 0) return [
      "Complete " + name + "'s onboarding or KYC if it asks for one, then mint $" + capital + ' of its yield asset on ' + chain + ' and hold it.',
      'Hold the asset through at least one full yield period and claim the yield from the protocol\'s own page when it lands.'];
    if (c.indexOf('stable') >= 0) return [
      'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ', keeping the collateral position open.',
      'Provide a smaller amount of the stable asset to its main liquidity pool so the account both mints and supplies.'];
    if (c.indexOf('insurance') >= 0) return [
      'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' for a position you actually hold, and keep the policy to expiry.',
      'Stake a smaller amount into the cover pool as well, if the protocol offers one, and keep it through the lock.'];
    if (c.indexOf('privacy') >= 0) return [
      'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' from the farm wallet, in one ordinary-sized deposit.',
      'Make one shielded transfer between your own two wallets a week later; never mix the farm wallet with unrelated funds.'];
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return [
      "Stake $" + capital + " of the chain's staking asset through " + name + ' on ' + chain + ' and keep the receipt token in the same wallet.',
      'Claim and restake the rewards once a month rather than selling them, so the position compounds on record.'];
    return [
      'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.',
      'Repeat a smaller deposit or an in-app action after two weeks, so the account shows a pattern of use, not one visit.'];
  }
  function farmStepsOf(p) {
    var chain = routeChain(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var acts = actionsFor(p, capital, chain);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm ' + p.name + ' with, keep its seed phrase offline, and fund it on ' + chain + ', the cheapest chain ' + p.name + ' runs on.', cost: 'nothing to create, and one exchange withdrawal fee to fund', time: '10 minutes' },
      { text: acts[0], cost: '$' + capital + ' of capital and ' + gasFor(chain), time: '15 minutes to set up' },
      { text: acts[1], cost: 'about $2 of gas a week at most', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity appears in more than one snapshot, and check it weekly: if ' + p.name + "'s TVL falls by a third, or its team goes silent, withdraw rather than add.", cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open " + p.name + "'s own points or rewards page and claim only from the link it publishes there; a claim site that asks for a fee or your seed phrase is a scam.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log as you go, so the position can be repeated, proven or unwound later.', cost: 'nothing but the log', time: '5 minutes' },
    ];
  }

  /* ---------- header ---------- */
  var totalImplied = DATA.rows.reduce(function (a, r) { return a + r.implied_value_usd; }, 0);
  function statChip(value, label) {
    return el('div', { 'class': 'stat' }, el('b', { text: value }), el('span', { text: label }));
  }
  var header = el('div', { 'class': 'top' },
    el('div', { 'class': 'ring', 'aria-hidden': 'true' }),
    el('div', { 'class': 'brand' },
      el('h1', null, 'TOKEN ', el('span', { 'class': 'thin', text: 'RADAR' })),
      el('p', { text: 'Protocols whose token does not exist yet, ranked by what their launch would be worth — and how to farm each one. Model ' + DATA.model_version + ', from the DefiLlama snapshot of ' + DATA.as_of + '.' })
    ),
    el('div', { 'class': 'stats' },
      statChip(String(DATA.stats.scanned), 'protocols scanned'),
      statChip(String(DATA.board_size), 'pre-token ranked'),
      statChip(DATA.watchlist_size + ' / ' + DATA.watchlist_size, 'watchlist covered'),
      statChip(fmtUsd(totalImplied), 'total implied value'),
      statChip(fmtMult(DATA.peers.global_median), 'median mcap / TVL')
    )
  );

  /* ---------- tabs ---------- */
  var tabBtns = {};
  function tabBtn(id, label) {
    var b = el('button', {
      'class': 'tab', role: 'tab', 'aria-selected': state.tab === id ? 'true' : 'false',
      onclick: function () { state.tab = id; render(); },
    }, label);
    tabBtns[id] = b;
    return b;
  }
  var tabs = el('div', { 'class': 'tabs', role: 'tablist' },
    tabBtn('board', 'The board'), tabBtn('live', 'Live tokens, set aside'), tabBtn('method', 'The model & method')
  );

  var body = el('div');

  /* ---------- board tab ---------- */
  function buildToolbar(count, total) {
    var search = el('input', {
      type: 'search', placeholder: 'Search name, slug, category…', value: state.q, 'aria-label': 'Search protocols',
      oninput: function () { state.q = search.value; refreshBoard(); },
    });
    var catSel = el('select', { 'aria-label': 'Filter by category', onchange: function () { state.category = catSel.value; refreshBoard(); } },
      [el('option', { value: 'all', text: 'All categories' })].concat(categories().map(function (c) {
        return el('option', { value: c, text: c, selected: state.category === c ? 'selected' : null });
      })));
    var chainSel = el('select', { 'aria-label': 'Filter by chain', onchange: function () { state.chain = chainSel.value; refreshBoard(); } },
      [el('option', { value: 'all', text: 'All chains' })].concat(chains().map(function (c) {
        return el('option', { value: c, text: c, selected: state.chain === c ? 'selected' : null });
      })));
    var wl = el('input', { type: 'checkbox', onchange: function () { state.wlOnly = wl.checked; refreshBoard(); } });
    if (state.wlOnly) wl.checked = true;
    var sortSel = el('select', { 'aria-label': 'Sort the board', onchange: function () { state.sort = sortSel.value; state.dir = -1; refreshBoard(); } },
      [['implied', 'Sort: implied value'], ['tvl', 'Sort: TVL'], ['change', 'Sort: 7d change'], ['age', 'Sort: time tokenless'], ['mult', 'Sort: base multiple']].map(function (pair) {
        return el('option', { value: pair[0], text: pair[1], selected: state.sort === pair[0] ? 'selected' : null });
      }));
    return el('div', { 'class': 'toolbar' },
      search, catSel, chainSel,
      el('label', { 'class': 'check' }, wl, ' Watchlist only'),
      sortSel,
      sandboxOn() ? el('span', { 'class': 'sandbox-note', text: 'Sandbox constants active — the board is re-ranked live; board.json is unchanged.' }) : null,
      el('span', { 'class': 'count', text: 'showing ' + count + ' of ' + total })
    );
  }

  var boardHost = el('div');
  function refreshBoard() {
    var rows = sortedRows(filtered());
    var maxImplied = rows.length ? Math.max.apply(null, rows.map(impliedOf)) : 0;
    var head = [['rank', '#'], ['name', 'Protocol'], ['cat', 'Category'], ['chains', 'Chains'], ['tvl', 'TVL'], ['change', '7d'], ['age', 'Tokenless'], ['mult', 'Base x'], ['implied', 'Implied value']];
    var table = el('table', null,
      el('thead', null, el('tr', null, head.map(function (h) {
        var sortable = ['tvl', 'change', 'age', 'mult', 'implied'].indexOf(h[0]) >= 0;
        return el('th', {
          'class': state.sort === h[0] ? 'sorted' : '',
          onclick: sortable ? function () {
            if (state.sort === h[0]) state.dir = -state.dir; else { state.sort = h[0]; state.dir = -1; }
            refreshBoard();
          } : null,
          text: h[1] + (state.sort === h[0] ? (state.dir < 0 ? ' ↓' : ' ↑') : ''),
        });
      }))),
      el('tbody', null, rows.map(function (r, i) {
        var iv = impliedOf(r);
        return el('tr', {
          'class': state.selected === r.slug ? 'sel' : '', tabindex: '0',
          onclick: function () { state.selected = r.slug; refreshBoard(); },
          onkeydown: function (ev) { if (ev.key === 'Enter') { state.selected = r.slug; refreshBoard(); } },
        },
          el('td', { text: String(sandboxOn() || state.sort !== 'implied' || state.dir !== -1 ? i + 1 : r.rank) }),
          el('td', { 'class': 'name' },
            el('span', { 'class': 'pname', text: r.name }),
            el('span', { 'class': 'badge ' + (r.watchlist ? 'wl' : 'early'), text: r.watchlist ? 'WATCHLIST' : 'EARLY' }),
            el('div', { 'class': 'pmeta', text: r.slug + (r.listed_at ? ' · tracked since ' + r.listed_at : '') })
          ),
          el('td', { 'class': 'tag', text: r.category || '—' }),
          el('td', { text: r.chains.slice(0, 2).join(', ') + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') }),
          el('td', { text: fmtUsd(r.tvl_usd) }),
          el('td', { 'class': r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(r.change_7d) }),
          el('td', { text: fmtAge(r.age_days) }),
          el('td', { text: fmtMult(r.base_multiple) }),
          el('td', null, fmtUsd(iv), el('div', { 'class': 'bar' }, el('i', { style: 'width:' + Math.max(2, Math.round((iv / maxImplied) * 100)) + '%' })))
        );
      }))
    );
    var detail = buildDetail(rows);
    boardHost.replaceChildren(
      buildToolbar(rows.length, DATA.rows.length),
      el('div', { 'class': 'split' },
        el('div', { 'class': 'boardwrap' }, rows.length ? table : el('div', { 'class': 'empty', text: 'No protocol matches that filter. Loosen it — the radar is wider than one category.' })),
        detail
      )
    );
  }

  function buildDetail(visibleRows) {
    var row = DATA.rows.find(function (r) { return r.slug === state.selected; }) || visibleRows[0] || DATA.rows[0];
    if (!row) return el('aside', { 'class': 'detail' }, el('div', { 'class': 'empty', text: 'Pick a protocol.' }));
    state.selected = row.slug;
    var peers = row.category ? DATA.peers.by_category[row.category] : null;
    var gm = growthMult(row, M.growth_weight), mm = maturityMult(row);
    var check = impliedOf(row) === row.implied_value_usd;
    var mathRows = [
      ['TVL (snapshot)', fmtUsd(row.tvl_usd)],
      ['x base multiple', fmtMult(row.base_multiple)],
      ['x growth (' + fmtPct(row.change_7d) + ' in 7d)', 'x' + gm.toFixed(3)],
      ['x maturity (' + fmtAge(row.age_days) + ' tokenless)', 'x' + mm.toFixed(3)],
    ];
    var detail = el('aside', { 'class': 'detail' },
      el('h2', { text: row.name }),
      el('div', { 'class': 'sub', text: 'Rank #' + row.rank + ' of ' + DATA.board_size + ' · ' + (row.category || 'uncategorised') + ' · ' + row.slug }),
      el('div', { 'class': 'chips' }, signals(row).map(function (s) { return el('span', { 'class': 'chip', text: s }); })),
      el('h3', { text: 'The record' }),
      el('div', { 'class': 'grid' },
        el('div', { 'class': 'cell' }, el('b', { text: fmtUsd(row.tvl_usd) }), el('span', { text: 'TVL' })),
        el('div', { 'class': 'cell' }, el('b', { 'class': row.change_7d !== null && row.change_7d < 0 ? 'neg' : 'pos', text: fmtPct(row.change_7d) }), el('span', { text: 'TVL change, 7d' })),
        el('div', { 'class': 'cell' }, el('b', { text: fmtAge(row.age_days) }), el('span', { text: 'with no token' })),
        el('div', { 'class': 'cell' }, el('b', { text: row.chains.length ? row.chains.slice(0, 4).join(', ') + (row.chains.length > 4 ? ' +' + (row.chains.length - 4) + ' more' : '') : '—' }), el('span', { text: 'chains' }))
      ),
      el('h3', { text: 'Why this rank — the model, line by line' }),
      el('div', { 'class': 'math' },
        mathRows.map(function (mr) { return el('div', { 'class': 'row' }, el('span', { text: mr[0] }), el('span', { text: mr[1] })); }),
        el('div', { 'class': 'row total' }, el('span', { text: 'Implied launch value' }), el('span', { text: fmtUsd(row.implied_value_usd) })),
        el('div', { 'class': 'note', text: peers
          ? 'The base multiple is measured, not asserted: ' + peers.n + ' traded ' + row.category + ' protocols in this snapshot have a median market cap of ' + fmtMult(peers.median) + ' their TVL; shrunk toward the global median (' + fmtMult(DATA.peers.global_median) + ', ' + DATA.peers.global_n + ' protocols) it gives ' + fmtMult(row.base_multiple) + '.'
          : 'Its category has no traded peers in this snapshot, so the base multiple is the global median: ' + fmtMult(DATA.peers.global_median) + ' across ' + DATA.peers.global_n + ' traded protocols.' })
      ),
      check ? el('div', { 'class': 'check', text: 'Page check: recomputed from the figures above — matches board.json.' }) : null,
      peers && peers.top.length ? el('h3', { text: 'Traded peers in ' + row.category }) : null,
      peers && peers.top.length ? el('table', { 'class': 'peers' },
        el('tbody', null, peers.top.map(function (p) {
          return el('tr', null,
            el('td', { 'class': 'name', text: p.name }),
            el('td', { text: fmtUsd(p.mcap_usd) }),
            el('td', { text: fmtMult(p.ratio) }));
        }))) : null,
      el('h3', { text: 'How to farm it — ' + farmStepsOf(row).length + ' steps' }),
      el('ol', { 'class': 'steps' }, farmStepsOf(row).map(function (st) {
        return el('li', null,
          st.text,
          el('div', { 'class': 'meta' },
            el('span', { text: 'Cost: ' + st.cost }),
            el('span', { text: 'Time: ' + st.time })
          ));
      })),
      el('div', { 'class': 'note', text: '' })
    );
    return detail;
  }

  /* ---------- live tab ---------- */
  function buildLive() {
    var table = el('table', { 'class': 'plain' },
      el('thead', null, el('tr', null, ['Protocol', 'Category', 'Market cap', 'TVL', 'Mcap / TVL', '7d'].map(function (h, i) {
        return el('th', { text: h, style: i < 2 ? 'text-align:left' : '' });
      }))),
      el('tbody', null, DATA.live.map(function (r) {
        return el('tr', null,
          el('td', { 'class': 'name' }, el('span', { 'class': 'pname', text: r.name }), el('div', { 'class': 'pmeta', text: r.slug })),
          el('td', { 'class': 'tag', text: r.category || '—' }),
          el('td', { text: fmtUsd(r.mcap_usd) }),
          el('td', { text: fmtUsd(r.tvl_usd) }),
          el('td', { text: fmtMult(r.ratio) }),
          el('td', { 'class': r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg', text: fmtPct(r.change_7d) })
        );
      }))
    );
    return el('div', { 'class': 'page' },
      el('h2', { text: 'Already trading — set aside, never ranked' }),
      el('p', null, 'These protocols have a token, so the market has already priced them. The board never mixes them into the ranking; they are shown for one reason: ', el('b', { text: 'their market-cap/TVL ratios are the yardstick' }), ' the board measures every pre-token protocol against, category by category. The largest ' + DATA.live_size + ' by market cap:'),
      table
    );
  }

  /* ---------- method tab ---------- */
  function shrunkMultiple(cat) {
    var s = DATA.peers.by_category[cat];
    if (!s) return DATA.peers.global_median;
    var raw = (s.n * s.median + M.shrink_k * DATA.peers.global_median) / (s.n + M.shrink_k);
    return Math.min(M.multiple_cap, Math.max(M.multiple_floor, raw));
  }
  function buildMethod() {
    var cats = Object.keys(DATA.peers.by_category).sort(function (a, b) {
      return DATA.peers.by_category[b].n - DATA.peers.by_category[a].n;
    });
    var gwOut = el('output', { text: state.gw.toFixed(2) });
    var scOut = el('output', { text: state.scale.toFixed(2) + 'x' });
    var gwSlider = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(state.gw) });
    gwSlider.addEventListener('input', function () { state.gw = parseFloat(gwSlider.value); gwOut.textContent = state.gw.toFixed(2); });
    var scSlider = el('input', { type: 'range', min: '0.5', max: '2', step: '0.05', value: String(state.scale) });
    scSlider.addEventListener('input', function () { state.scale = parseFloat(scSlider.value); scOut.textContent = state.scale.toFixed(2) + 'x'; });
    return el('div', { 'class': 'page' },
      el('h2', { text: 'What the radar does' }),
      el('p', null, 'It reads the sealed DefiLlama snapshot of ' + DATA.as_of + ' (' + DATA.stats.scanned + ' protocols at or above $5M TVL) and asks one question of each: ', el('b', { text: 'does its token exist yet, and if not, what would the launch be worth?' }), ' A protocol counts as pre-token when the snapshot records no market cap, no CoinGecko id and no symbol for it. Of the ' + DATA.stats.scanned + ', ' + DATA.stats.live_set_aside + ' already trade and are set aside, ' + DATA.stats.products_set_aside + ' are pre-token but are wrapped, staked or bridged products of a token that trades (or an exchange surface or a versioned pool) and are set aside with them, and ', el('b', { text: DATA.board_size + ' are ranked' }), ': all ' + DATA.watchlist_size + ' of the house watchlist, plus ' + DATA.early_size + ' more below its $50M floor that pass the same test.'),
      el('h2', { text: 'The value model (' + DATA.model_version + ')' }),
      el('div', { 'class': 'formula', text: 'implied value  =  TVL  x  base multiple  x  growth multiplier  x  maturity multiplier' }),
      el('ul', null,
        el('li', null, el('b', { text: 'Base multiple — measured, not asserted. ' }), 'For each category, the median market-cap/TVL of its traded protocols in this snapshot (' + DATA.peers.global_n + ' protocols; global median ' + fmtMult(DATA.peers.global_median) + '), with each peer\'s ratio first capped at ' + M.ratio_cap + 'x so one freak peer cannot set a category\'s price, shrunk toward the global median by peer count — (n x category median + ' + M.shrink_k + ' x global) / (n + ' + M.shrink_k + ') — and clamped to [' + M.multiple_floor + ', ' + M.multiple_cap + ']. A category with many peers speaks for itself; a thin one borrows the market\'s average.'),
        el('li', null, el('b', { text: 'Growth. ' }), 'The 7-day TVL change, clamped to [' + M.growth_floor + '%, +' + M.growth_cap + '%], moves the value by up to ' + Math.round(M.growth_weight * 100) + '% of itself: growth multiplier = 1 + change/100 x ' + M.growth_weight + '. One hot week helps; it cannot carry a board.'),
        el('li', null, el('b', { text: 'Maturity. ' }), 'The longer a protocol has run with no token, the more of its value the model credits: 0.6 on day one, rising linearly to 1.0 at three years (' + M.maturity_days + ' days). An unknown listing date counts as one year.'),
        el('li', null, el('b', { text: 'No names. ' }), 'No protocol is special-cased anywhere in the model: the same function, fed only the snapshot\'s figures, scores every row. Change the figures and the board changes; that is what makes it a model rather than a list.')
      ),
      el('h2', { text: 'Base multiples by category, as measured in this snapshot' }),
      el('table', { 'class': 'plain' },
        el('thead', null, el('tr', null, ['Category', 'Traded peers', 'Median mcap/TVL', 'Multiple used'].map(function (h, i) {
          return el('th', { text: h, style: i === 0 ? 'text-align:left' : '' });
        }))),
        el('tbody', null, cats.map(function (c) {
          var s = DATA.peers.by_category[c];
          return el('tr', null,
            el('td', { 'class': 'name', text: c }),
            el('td', { text: String(s.n) }),
            el('td', { text: fmtMult(s.median) }),
            el('td', { text: fmtMult(shrunkMultiple(c)) }));
        }))),
      el('h2', { text: 'Stress it yourself' }),
      el('p', { text: 'Two of the model\'s constants, live: drag them and the board re-ranks. The file board.json never changes — this is a sandbox on the page, so a reader can see how much of a rank is the protocol and how much is the model.' }),
      el('div', { 'class': 'sliders' },
        el('label', null, 'Growth weight (model: ' + M.growth_weight + ')', gwSlider, gwOut),
        el('label', null, 'Base multiple scale (model: 1.00x)', scSlider, scOut),
        el('button', { 'class': 'btn', onclick: function () { state.gw = M.growth_weight; state.scale = 1; render(); }, text: 'Reset to the model' })
      ),
      el('h2', { text: 'What an implied value is — and is not' }),
      el('p', { text: 'It is a claim about a hypothetical: if this protocol issued a token today, and the market priced its TVL the way it prices its traded peers\', the token would be worth about this. It is not a prediction that a token will exist, or when, or that any airdrop will follow. The farm plans are the practical half of the same claim: small, survivable positions, held long enough to count, in protocols whose record — not whose marketing — earned the rank.' }),
      el('p', { text: 'Data: ' + DATA.source + '. The page runs entirely from that snapshot; it makes no network calls and knows nothing the snapshot does not.' })
    );
  }

  /* ---------- render ---------- */
  function render() {
    Object.keys(tabBtns).forEach(function (id) {
      tabBtns[id].setAttribute('aria-selected', state.tab === id ? 'true' : 'false');
    });
    if (state.tab === 'board') {
      body.replaceChildren(boardHost);
      refreshBoard();
    } else if (state.tab === 'live') {
      body.replaceChildren(buildLive());
    } else {
      body.replaceChildren(buildMethod());
    }
  }

  var foot = el('div', { 'class': 'foot', text: 'Token Radar · model ' + DATA.model_version + ' · snapshot of ' + DATA.as_of + ' · every figure on this page is recomputed from the snapshot by the page itself · implied values are the model\'s claims, not promises, and not financial advice.' });

  if (!state.selected && DATA.rows.length) state.selected = DATA.rows[0].slug;
  app.replaceChildren(header, tabs, body, foot);
  render();
})();
