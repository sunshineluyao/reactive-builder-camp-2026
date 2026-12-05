// SPDX-License-Identifier: MIT
// A review describes the selected market evidence and a desk action for one matched alert.
(function (root) {
  'use strict';
  const model = typeof module === 'object' && module.exports ? require('../model/runtime.js') : root.StablecoinAI;
  const contexts = {
    absent: 'Evidence at signing', market: 'Archived exchange prices', lookup: 'One-lookup trial',
    corroborated: 'Synthetic · corroborated', 'pool-only': 'Synthetic · pool only',
    missing: 'Synthetic · missing price', import: 'Imported evidence'
  };
  const actions = {observe:'Keep monitoring', escalate:'Escalate now', verify:'Request an independent check'};
  const references = ['USDC/USD', 'USDT/USD'];
  const verification = {offline:'offline-public-snapshot', live:'public-rpc-verified', local:'local-rehearsal'};
  const feedback = {
    abstained: 'The model withheld a recommendation for this evidence.',
    verification: 'You requested another check before deciding whether to page the treasury.',
    agrees: 'Your choice agrees with the displayed recommendation.',
    overrides: 'Your choice overrides the displayed recommendation.'
  };
  function stamp(value) {
    return Number.isSafeInteger(value) && value > 0 && value < 253402300800
      ? new Date(value * 1000).toISOString().replace('.000Z','Z') : null;
  }
  function quoteInput(q, name, observedAt, provenance) {
    const time = stamp(q?.observedAt);
    const ageSeconds = time ? observedAt - q.observedAt : null;
    const source = typeof q?.source === 'string' ? q.source : null;
    const price = Number.isSafeInteger(q?.usdMicros) && q.usdMicros > 0 && q.usdMicros <= 10000000 ? q.usdMicros : null;
    let status = 'available';
    if (!q) status = 'missing';
    else if (!time || !price || !model.validSource(source,provenance)) status = 'invalid';
    else if (ageSeconds < 0) status = 'future';
    else if (ageSeconds > 300) status = 'stale';
    return {pair:name, usdMicros:price, source, observedAtUtc:time, ageSeconds, status};
  }
  function evidenceFor(kind, alert, packet, output) {
    const matches = packet?.schema === 'stablecoin-evidence/v1' && packet.alertId === alert.evidenceId &&
      packet.pair === 'USDC/USDT' && ['observed','synthetic'].includes(packet.provenance);
    const quotes = references.map(pair => quoteInput(matches ? packet.references?.[pair] : null, pair, alert.observedAt, packet?.provenance));
    const history = matches && Array.isArray(packet.history) ? packet.history : [];
    const newest = history.at(-1);
    const historyUtc = stamp(newest?.observedAt);
    return {kind, provenance: matches ? packet.provenance : 'none',
      packetStatus: !packet ? 'absent' : !matches ? 'context-mismatch' : output.inferenceRan ? 'scored' : output.code,
      references:quotes, pairHistory:{count:history.length, latestCloseUtc:historyUtc,
        latestAgeSeconds:historyUtc ? alert.observedAt - newest.observedAt : null,
        latestSource:typeof newest?.source === 'string' ? newest.source : null}};
  }
  function deskDecision(action, evidence, output) {
    if (!Object.hasOwn(actions,action)) throw Error('Unknown desk action');
    const comparison = !output.inferenceRan ? 'abstained' : action === 'verify' ? 'verification' :
      action === output.decision ? 'agrees' : 'overrides';
    const next = [];
    if (action === 'escalate') next.push('Give the on-call reviewer the source receipt and the two USD-reference statuses.');
    if (action === 'observe') next.push('Check the next traded USDC/USDT minute close and reassess if the same-direction gap still exceeds 50 bp.');
    const unavailable = evidence.references.filter(q=>q.status!=='available').map(q=>q.pair);
    if (unavailable.length) next.push('Obtain traded dollar prices for {0}, with source links and closes within the five minutes ending at the alert.'.replace('{0}',unavailable.join(' + ')));
    if (evidence.pairHistory.count < 2 || ['missing_history','invalid_history','stale_history'].includes(output.code)) {
      next.push('Recover at least two sourced USDC/USDT closes in the preceding 15 minutes, including one from the last five minutes.');
    }
    if (action === 'verify' && unavailable.length===0) next.push('Cross-check the dollar prices against an independent venue at the alert time and compare the next traded pair close.');
    if (evidence.kind === 'import' && !output.inferenceRan && !unavailable.length) next.push('Check the imported packet against the model’s stated evidence requirements.');
    if (evidence.provenance === 'synthetic') next.push('Obtain observed prices before acting on this illustration.');
    return {action,comparison,next};
  }
  function build({result, mode, evidence, output, choice, decidedAtUtc, exportedAtUtc, language, translate, rationale = null}) {
    return {schema:'pegpulse-review-handoff/v1', language, exportedAtUtc,
      alert:{...result.alert, observedAtUtc:stamp(result.alert.observedAt), pair:'USDC/USDT'},
      receipts:{verificationAtExport:verification[mode],legs:result.legs}, evidence,
      model:{version:output.modelVersion, decision:output.decision,
        reasonCode:evidence.packetStatus === 'absent' && !output.inferenceRan ? 'no_reference_packet' : output.code, runtimeReasonCode:output.code,
        inferenceRan:output.inferenceRan, priorityScore:output.score, scoreIsCalibratedProbability:false},
      reviewer:{action:choice.action, rationale, decidedAtUtc, comparison:choice.comparison,
        nextCheck:choice.next.map(translate).join(' ')}};
  }
  const api = {contexts,actions,feedback,stamp,evidenceFor,deskDecision,build};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PegPulseHandoff = api;
})(globalThis);
