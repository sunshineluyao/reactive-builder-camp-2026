// SPDX-License-Identifier: MIT
// Each trial permits at most one historical evidence request. Nothing signs or sends a transaction.
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const model = node ? require('../model/runtime.js') : root.StablecoinAI;
  const handoff = node ? require('./handoff.js') : root.PegPulseHandoff;
  const cryptoApi = root.crypto || (node && require('node:crypto').webcrypto);
  const sources = {
    'USDC/USD': {venue:'Bitstamp', file:'bitstamp-usdc-usd.json'},
    'USDT/USD': {venue:'Coinbase', file:'coinbase-usdt-usd.json'}
  };
  const pairs = Object.keys(sources);
  const reasons = {
    only:'This is the missing dollar price needed to compare the two assets.',
    base:'Both prices are missing. Check USDC first because the pair traded below parity.',
    quote:'Both prices are missing. Check USDT first because the pair traded above parity.'
  };
  function decision(output) {
    return {decision:output.decision, reasonCode:output.code, inferenceRan:output.inferenceRan, score:output.score};
  }
  function gaps(alert, packet, output) {
    return handoff.evidenceFor('lookup', alert, packet, output).references
      .filter(ref => ref.status !== 'available').map(ref => ref.pair);
  }
  function create(alert, packet, mask, limit, outage, mode = 'archive') {
    if (packet?.alertId !== alert.evidenceId || packet.provenance !== 'observed' ||
        !['both','neither',...pairs].includes(mask) || ![0,1].includes(limit) || !['archive','exchange'].includes(mode)) {
      throw Error('Invalid lookup trial');
    }
    const hidden = mask === 'both' ? pairs.slice() : mask === 'neither' ? [] : [mask];
    const context = {...packet, references:{...packet.references}};
    for (const pair of hidden) delete context.references[pair];
    const before = model.assess(alert, context);
    return {alert, context, audit:{
      policy:'pegpulse-one-lookup/v1', sourceMode:mode === 'archive' ? 'archived-exchange-replay' : 'historical-exchange-api', hidden,
      budget:limit, used:0, simulateOutage:outage, outcome:'ready', request:null,
      before:decision(before), after:decision(before), unresolved:gaps(alert,context,before)
    }};
  }
  // The policy sees only which references remain usable and the direction of the public quote.
  function choose(alert, missing) {
    if (missing.length === 1) return {pair:missing[0], reason:'only'};
    return alert.priceBps < 10000 ? {pair:pairs[0], reason:'base'} : {pair:pairs[1], reason:'quote'};
  }
  function closeAtEvent(pair, raw, asOf) {
    let rows;
    if (pair === 'USDC/USD') {
      if (raw?.data?.pair !== pair || !Array.isArray(raw.data.ohlc)) throw Error('invalid_archive');
      rows = raw.data.ohlc.map(row => [Number(row.timestamp), row.close, row.volume]);
    } else if (pair === 'USDT/USD' && Array.isArray(raw)) {
      rows = raw.map(row => [row[0], row[4], row[5]]);
    } else throw Error('invalid_archive');
    const closes = new Map();
    for (const [start, price, volume] of rows) {
      const end = start + 60;
      if (!Number.isSafeInteger(start) || start % 60 || end >= asOf || asOf - end > 300 ||
          !Number.isFinite(Number(volume)) || Number(volume) <= 0) continue;
      const usdMicros = Math.round(Number(price) * 1e6);
      if (!Number.isSafeInteger(usdMicros) || usdMicros <= 0 || usdMicros > 10000000 ||
          (closes.has(end) && closes.get(end) !== usdMicros)) throw Error('invalid_archive');
      closes.set(end,usdMicros);
    }
    if (!closes.size) throw Error('no_eligible_close');
    const observedAt = Math.max(...closes.keys());
    return {observedAt, usdMicros:closes.get(observedAt)};
  }
  function validIndex(index, alert) {
    const last = (Math.floor(alert.observedAt / 60) - 1) * 60;
    const start = last - 14 * 60;
    const expected = {
      'USDC/USD':'https://www.bitstamp.net/api/v2/ohlc/usdcusd/?step=60&limit=15&end=' + last,
      'USDT/USD':'https://api.exchange.coinbase.com/products/USDT-USD/candles?start=' +
        handoff.stamp(start) + '&end=' + handoff.stamp(last) + '&granularity=60'
    };
    return index?.alertId === alert.evidenceId && index.asOf === alert.observedAt &&
      pairs.every(pair => index.sources?.[pair]?.url === expected[pair] &&
        /^[0-9a-f]{64}$/.test(index.sources[pair].sha256));
  }
  async function run(trial, index, readSource) {
    const {audit, alert, context} = trial;
    if (audit.outcome !== 'ready') return;
    if (!audit.unresolved.length || Math.abs(alert.priceBps - 10000) <= 50) {
      audit.outcome = 'no_lookup_needed';
      return;
    }
    if (!audit.budget) { audit.outcome = 'no_budget'; return; }
    const selected = choose(alert,audit.unresolved);
    const source = sources[selected.pair];
    if (!validIndex(index,alert)) { audit.outcome = 'invalid_index'; return; }
    const record = index.sources[selected.pair];
    audit.used = 1;
    audit.outcome = 'pending';
    const archive = audit.sourceMode === 'archived-exchange-replay';
    audit.request = {pair:selected.pair, venue:source.venue, reasonCode:selected.reason,
      reason:reasons[selected.reason], url:record.url, archiveFile:source.file,
      expectedSha256:archive ? record.sha256 : null, responseSha256:null, verifiedSha256:null, observation:null};
    try {
      if (audit.simulateOutage) throw Error('simulated_outage');
      const raw = await readSource(archive ? source.file : record.url, archive);
      const bytes = new TextEncoder().encode(raw);
      const hash = Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',bytes)),
        value => value.toString(16).padStart(2,'0')).join('');
      audit.request.responseSha256 = hash;
      if (archive && hash !== record.sha256) throw Error('checksum_mismatch');
      if (archive) audit.request.verifiedSha256 = hash;
      const quote = {...closeAtEvent(selected.pair,JSON.parse(raw),alert.observedAt),source:record.url};
      context.references[selected.pair] = quote;
      audit.request.observation = {...quote, observedAtUtc:handoff.stamp(quote.observedAt)};
      audit.outcome = 'recovered';
    } catch (error) {
      const known = ['simulated_outage','no_eligible_close','checksum_mismatch','invalid_archive'];
      audit.outcome = known.includes(error.message) ? error.message : 'source_unavailable';
    }
    const after = model.assess(alert,context);
    audit.after = decision(after);
    audit.unresolved = gaps(alert,context,after);
  }
  const api = {create,run,validIndex,closeAtEvent};
  if (node) module.exports = api;
  else root.PegPulseLookup = api;
})(globalThis);
