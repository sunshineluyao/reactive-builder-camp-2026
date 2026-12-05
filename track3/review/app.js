// SPDX-License-Identifier: MIT
'use strict';
(() => {
  const {text, lang} = window.PegPulseLocale;
  const proof = window.ReceiptProof;
  const ai = window.StablecoinAI;
  const handoff = window.PegPulseHandoff;
  const $ = id => document.getElementById(id);
  const deskIntro = $('desk-quote').textContent;
  const scenarios = Array.from(document.querySelectorAll('[data-kind]'));
  const names = {origin:'Origin quote', reactive:'Reactive evaluation', destination:'Destination callback'};
  const events = {origin:'PriceObserved', reactive:'QuoteRouted', destination:'PriceDeviation'};
  const contracts = {origin:'QuoteSource', reactive:'ReactiveAlert', destination:'AlertSink'};
  const modes = {
    local:['Local EVM rehearsal','Three saved receipts from private Anvil chains. Local contracts emulate cross-chain delivery.'],
    live:['Public testnet · RPC verified','Three RPCs returned matching receipts in canonical blocks on Ethereum Sepolia, Reactive Lasna and Base Sepolia.'],
    offline:['Offline public snapshot · unconfirmed','Saved event data match across three receipts. Public-chain inclusion has not been verified in this session.']
  };
  let active = null;
  let epoch = 0;
  let fallback = null;
  let currentMode = null;
  let importedPacket = null;
  let marketPacket = null;
  let publishedRun = null;
  let lookupIndex = null;
  let lookupTrial = null;
  let assessment = null;
  let choice = null;
  let choiceAt = null;
  const decisions = new Map();
  let reviewRevision = 0;
  const defaultSource = new URLSearchParams(location.search).get('source') || 'published';

  function element(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = text(value);
    return node;
  }
  function status(title, detail, state) {
    $('mode').textContent = text(title);
    $('verification').textContent = text(detail);
    document.querySelector('.run-notice').dataset.state = state;
  }
  function clearChoice() {
    choice = null;
    choiceAt = null;
    $('task-feedback').textContent = '';
    $('review-next').textContent = '';
    $('review-note').value = '';
    $('print-note').textContent = '';
    $('recorded-choice').hidden = true;
    $('export-review').disabled = true;
    for (const button of document.querySelectorAll('[data-answer]')) button.setAttribute('aria-pressed','false');
  }
  function showChoice(saved, restored = false) {
    choice = saved.choice;
    choiceAt = saved.at;
    const kind = assessment.evidence.kind;
    for (const button of document.querySelectorAll('[data-answer]')) button.setAttribute('aria-pressed',String(button.dataset.answer === choice.action));
    const parts = [handoff.contexts[kind], handoff.actions[choice.action], handoff.feedback[choice.comparison]];
    if (restored) parts.push('Restored your decision for this evidence.');
    $('task-feedback').textContent = parts.map(text).join(' · ');
    $('review-next').textContent = choice.next.map(text).join(' ');
    $('review-note').value = saved.rationale;
    $('print-note').textContent = saved.rationale;
    $('recorded-choice').hidden = false;
    $('export-review').disabled = false;
  }
  function reset() {
    active = null;
    fallback = null;
    currentMode = null;
    importedPacket = null;
    marketPacket = null;
    publishedRun = null;
    lookupIndex = null;
    lookupTrial = null;
    $('lookup').hidden = true;
    $('lookup-mask').value = 'USDC/USD';
    $('lookup-limit').value = '1';
    $('lookup-channel').value = 'archive';
    $('lookup-outage').checked = false;
    assessment = null;
    decisions.clear();
    reviewRevision = 0;
    clearChoice();
    document.querySelector('.review-task').hidden = true;
    $('live-check').hidden = true;
    $('live-check').disabled = false;
    $('live-progress').textContent = '';
    $('market-links').hidden = true;
    for (const kind of ['market','absent','lookup']) document.querySelector(`[data-kind="${kind}"]`).hidden = true;
    $('return-context').hidden = true;
    $('result-type').textContent = text('Queue decision');
    $('snapshot').hidden = true;
    $('legs').replaceChildren(element('li','empty','Awaiting matched receipts.'));
    $('desk-quote').textContent = deskIntro;
    for (const id of ['price','distance','count']) $(id).textContent = '—';
    $('queue').textContent = text('Awaiting evidence');
    $('evidence-id').textContent = text('Awaiting matched receipts');
    $('decision-label').textContent = text('Awaiting receipts');
    $('reason').textContent = '';
    $('score').textContent = '';
    $('features').replaceChildren();
    $('source-kind').textContent = text('References load after receipt validation.');
    $('context-data').textContent = text('Awaiting model inputs');
    $('context-error').textContent = '';
    $('context-input').disabled = true;
    delete $('result-box').dataset.decision;
    for (const btn of scenarios) btn.disabled = true;
  }
  function shortHash(value) { return value.slice(0,12) + '…' + value.slice(-8); }
  function explorer(role, path, value, text) {
    const a = element('a', 'hash', text);
    a.href = proof.networks[role].explorer + '/' + path + '/' + value;
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    return a;
  }
  function legNode(role, index, mode, leg) {
    const row = element('li','leg');
    row.dataset.role = role;
    const marker = element('span','leg-marker',index + 1);
    marker.setAttribute('aria-hidden','true');
    const body = element('div','leg-body');
    const chain = mode === 'local' ? 'Local EVM · chain ' + leg.chainId : proof.networks[role].name;
    body.append(element('h3','',names[role]),element('p','chain',chain + ' · ' + events[role]));
    const tx = mode === 'local' ? element('span','hash',shortHash(leg.txHash)) : explorer(role,'tx',leg.txHash,shortHash(leg.txHash));
    tx.title = leg.txHash;
    const ids = element('div','leg-ids');
    ids.append(tx,element('span','caption','Log ' + leg.logIndex));
    const details = element('details','leg-detail');
    details.append(element('summary','','Receipt details'));
    const full = element('div','full-coordinates');
    full.append(element('code','','Transaction ' + leg.txHash),element('code','',contracts[role] + ' · emitter'));
    const emitter = mode === 'local' ? element('code','',leg.address) : explorer(role,'address',leg.address,leg.address);
    full.append(emitter,element('code','','Block ' + leg.blockNumber + ' · ' + leg.blockHash));
    details.append(full);
    body.append(ids,details);
    row.append(marker,body);
    return row;
  }
  function row(label, value) {
    const r = element('div','');
    r.append(element('dt','',label),element('dd','',value));
    return r;
  }
  function sourceName(source) {
    if (!source) return '';
    try { return new URL(source).hostname || source; } catch { return source; }
  }
  function sourceTime(utc, age, source) {
    if (!utc) return text('No timestamp');
    const interval = age === 0 ? 'At the alert time' : age < 0 ? String(-age) + ' s after alert' : String(age) + ' s before alert';
    return [utc.replace('T',' '), text(interval), sourceName(source)].filter(Boolean).join(' · ');
  }
  function showInputs(alert, evidence) {
    const history = evidence.pairHistory;
    const cells = [row('Receipt quote', (alert.priceBps / 10000).toFixed(4) + ' USDT')];
    for (const ref of evidence.references) {
      const price = ref.usdMicros === null ? '' : '$' + (ref.usdMicros / 1000000).toFixed(6);
      const statusLabels = {missing:'Missing',invalid:'Invalid reference',stale:'Stale reference',future:'After the alert'};
      const parts = [price, statusLabels[ref.status] && text(statusLabels[ref.status])];
      if (ref.observedAtUtc) parts.push(sourceTime(ref.observedAtUtc, ref.ageSeconds, ref.source));
      cells.push(row(ref.pair, parts.filter(Boolean).join(' · ')));
    }
    cells.push(row('Prior pair quotes', String(history.count)),
      row('Latest prior close', history.latestCloseUtc ? sourceTime(history.latestCloseUtc, history.latestAgeSeconds, history.latestSource) : 'Missing'),
      row('Observation time (UTC)', handoff.stamp(alert.observedAt)));
    $('features').replaceChildren(...cells);
  }
  function assess(kind, context) {
    if (!active) return;
    for (const btn of scenarios) btn.setAttribute('aria-pressed',String(btn.dataset.kind === kind));
    const alert = active.alert;
    let evidence = null;
    if (kind === 'market') evidence = marketPacket;
    else if (kind === 'lookup') evidence = lookupTrial.context;
    else if (kind === 'import') evidence = context;
    else if (kind !== 'absent') evidence = ai.demoContext(alert,kind);
    const output = ai.assess(alert,evidence);
    assessment = {output, evidence:handoff.evidenceFor(kind,alert,evidence,output)};
    if (kind === 'lookup') assessment.evidence.lookup = lookupTrial.audit;
    const waitingForLookup = kind === 'lookup' && lookupTrial.audit.outcome === 'pending';
    for (const button of document.querySelectorAll('[data-answer]')) button.disabled = waitingForLookup;
    clearChoice();
    if (decisions.has(kind) && !waitingForLookup) showChoice(decisions.get(kind),true);
    const syntheticReplay = ['corroborated','pool-only','missing'].includes(kind);
    $('return-context').hidden = !syntheticReplay || (currentMode === 'local' && !importedPacket) || Boolean(marketPacket && !importedPacket);
    $('return-context').textContent = text(importedPacket ? 'Return to imported context' : 'Return to alert evidence');
    $('result-type').textContent = text(kind === 'lookup' ? 'Model decision for this trial' : kind === 'market' ? 'Retrospective model decision' : syntheticReplay && currentMode !== 'local' ? 'Replay decision · synthetic context' : 'Queue decision');
    $('source-kind').textContent = text(kind === 'absent'
      ? 'No external reference packet supplied. Import one to assess the observed alert or select a synthetic replay.'
      : kind === 'lookup' ? 'One-lookup replay · only the visible and recovered references reach the model.'
      : kind === 'market' ? 'Archived market data · closed before the signed quote and retrieved afterward.'
      : kind === 'import' ? 'Imported packet · author declares ' + output.provenance + ' inputs.'
      : 'Synthetic reference packet · illustrative USD quotes and pair history.');
    const sources = $('market-links');
    sources.hidden = kind !== 'market' || !output.inferenceRan;
    sources.replaceChildren();
    if (!sources.hidden) {
      for (const [label, entry] of [['Bitstamp · USDC/USD',evidence.references['USDC/USD']],
        ['Coinbase · USDT/USD',evidence.references['USDT/USD']],['Binance · USDC/USDT',evidence.history[0]]]) {
        const a = element('a','',label); a.href = entry.source; a.target = '_blank'; a.rel = 'noopener noreferrer'; sources.append(a);
      }
    }
    $('context-error').textContent = '';
    $('result-box').dataset.decision = output.decision;
    $('decision-label').textContent = lang === 'zh' ? output.labelZh : output.label;
    $('reason').textContent = lang === 'zh' ? output.reasonZh : output.reason;
    $('score').textContent = text(Number.isFinite(output.score) ? 'Priority score (uncalibrated) ' + (output.score > 0 && output.score < 0.001 ? output.score.toExponential(2) : output.score.toFixed(3)) : 'Score withheld');
    showInputs(alert,assessment.evidence);
    $('context-data').textContent = JSON.stringify({alert,context:evidence,output},null,2);
  }
  const lookupOutcomes = {
    ready:'The agent has not made a request.',
    pending:'Reading the selected price source…',
    recovered:'Recovered a traded minute close.',
    no_budget:'No request was permitted.',
    no_lookup_needed:'The available evidence already supports a decision.',
    simulated_outage:'Simulated outage. The selected source returned no observation.',
    source_unavailable:'The source could not be reached. Its price remains missing.',
    invalid_index:'The archive does not match this alert.',
    invalid_archive:'The selected response could not be validated.',
    checksum_mismatch:'The response failed its checksum.',
    no_eligible_close:'No eligible traded close in the five minutes before the alert.'
  };
  function renderLookup() {
    const audit = lookupTrial.audit;
    $('lookup-run').disabled = audit.outcome !== 'ready';
    $('lookup-new').hidden = audit.outcome === 'ready';
    $('lookup-spend').textContent = text('Lookups used: {0} / {1}'.replace('{0}',audit.used).replace('{1}',audit.budget));
    const request = audit.request;
    $('lookup-status').textContent = request ? request.venue + ' · ' + request.pair : text('Evidence before the lookup');
    $('lookup-why').textContent = request ? text(request.reason) : '';
    const observation = request?.observation;
    const closed = observation ? '$' + (observation.usdMicros / 1e6).toFixed(6) + ' · ' + observation.observedAtUtc : '';
    $('lookup-observation').textContent = [text(lookupOutcomes[audit.outcome]), closed].filter(Boolean).join(' ');
    const labels = {insufficient:'Score withheld',observe:'Continue observation',escalate:'Escalate review'};
    $('lookup-result').textContent = text('Model decision') + ' · ' + text(labels[audit.before.decision]) +
      (audit.outcome === 'ready' || audit.outcome === 'pending' ? '' : ' → ' + text(labels[audit.after.decision]));
    $('lookup-missing').textContent = audit.unresolved.length ?
      text('Still needed: {0}'.replace('{0}',audit.unresolved.join(' + '))) : '';
    $('lookup-source').hidden = !request;
    if (request) $('lookup-source').href = request.url;
    else $('lookup-source').removeAttribute('href');
    $('lookup-handoff').hidden = audit.outcome === 'pending' || audit.outcome === 'ready';
  }
  function newLookup(select = true) {
    if (!active || !marketPacket || !lookupIndex) return;
    lookupTrial = window.PegPulseLookup.create(active.alert,marketPacket,$('lookup-mask').value,
      Number($('lookup-limit').value),$('lookup-outage').checked,$('lookup-channel').value);
    decisions.delete('lookup');
    renderLookup();
    if (select) { ++reviewRevision; assess('lookup'); }
  }
  async function enableLookup(current, select) {
    try {
      const response = await fetch('../evidence/market/lookup/index.json');
      if (!response.ok) throw Error();
      const index = await response.json();
      if (current !== epoch) return;
      if (!window.PegPulseLookup.validIndex(index,active.alert)) throw Error();
      lookupIndex = index;
      $('lookup').hidden = false;
      document.querySelector('[data-kind="lookup"]').hidden = false;
      newLookup(false);
      if (select && reviewRevision === 0) {
        assess('lookup');
        if (location.hash === '#lookup') $('lookup').scrollIntoView();
      }
    } catch {
      if (current === epoch) {
        $('lookup').hidden = false;
        $('lookup-run').disabled = true;
        $('lookup-new').hidden = true;
        $('lookup-status').textContent = text('The exchange archive for this alert is unavailable.');
        for (const id of ['lookup-spend','lookup-why','lookup-observation','lookup-result','lookup-missing']) $(id).textContent = '';
        $('lookup-source').hidden = true; $('lookup-handoff').hidden = true;
      }
    }
  }
  for (const id of ['lookup-mask','lookup-limit','lookup-channel','lookup-outage']) $(id).addEventListener('change',() => newLookup());
  $('lookup-new').addEventListener('click',() => newLookup());
  $('lookup-run').addEventListener('click',async () => {
    const trial = lookupTrial;
    if (!trial || trial.audit.outcome !== 'ready') return;
    ++reviewRevision;
    decisions.delete('lookup');
    const work = window.PegPulseLookup.run(trial,lookupIndex,async (target, archive) => {
      const url = archive ? '../evidence/market/lookup/' + target : target;
      const response = await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',
        redirect:'error',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw Error('source_unavailable');
      return response.text();
    });
    renderLookup();
    assess('lookup');
    await work;
    if (trial !== lookupTrial) return;
    renderLookup();
    if (assessment?.evidence.kind === 'lookup') assess('lookup');
  });
  $('lookup-handoff').addEventListener('click',() => {
    if (!lookupTrial) return;
    ++reviewRevision;
    assess('lookup');
    $('task-heading').focus();
  });
  function accept(result, mode) {
    active = result;
    currentMode = mode;
    const a = result.alert;
    status(...modes[mode],mode);
    $('snapshot').hidden = true;
    const quote = (a.priceBps / 10000).toFixed(4);
    $('price').textContent = quote;
    $('desk-quote').textContent = text('This test quote offers ' + quote + ' USDT for 1 USDC. Check the receipts and dollar prices, then leave a decision for the next shift.');
    $('distance').textContent = (Math.abs(a.priceBps - 10000) / 100).toFixed(2) + '%';
    $('count').textContent = '3 / 3';
    $('queue').textContent = text('1 unique alert');
    $('evidence-id').textContent = a.evidenceId;
    $('legs').replaceChildren(...proof.roles.map((role,i) => legNode(role,i,mode,result.legs[role])));
    if (!ai || typeof ai.assess !== 'function' || typeof ai.demoContext !== 'function') {
      $('decision-label').textContent = text('Model unavailable');
      $('reason').textContent = text('The model weights or runtime could not be loaded.');
      return;
    }
    for (const btn of scenarios) btn.disabled = false;
    $('context-input').disabled = false;
    document.querySelector('.review-task').hidden = false;
    assess(mode === 'local' ? 'corroborated' : 'absent');
  }
  async function rpc(role, method, params, endpoint) {
    let response;
    try {
      response = await fetch(endpoint,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),
        signal:AbortSignal.timeout(18000)
      });
    } catch {
      throw new proof.RpcUnavailableError(proof.networks[role].name + ' RPC could not complete ' + method + '.');
    }
    if (!response.ok) {
      const message = proof.networks[role].name + ' RPC returned HTTP ' + response.status + '.';
      if ([408,429].includes(response.status) || response.status >= 500) throw new proof.RpcUnavailableError(message);
      throw new Error(message);
    }
    const answer = await response.json();
    if (answer?.jsonrpc !== '2.0' || answer.id !== 1 || answer.error || !Object.hasOwn(answer,'result')) {
      throw Error(proof.networks[role].name + ' RPC could not complete ' + method + '.');
    }
    return answer.result;
  }
  async function readFile(file) {
    if (!file) throw Error('Choose a JSON file.');
    if (file.size > 4 * 1024 * 1024) throw Error('Choose a JSON file smaller than 4 MiB.');
    return JSON.parse(await file.text());
  }
  async function load(getManifest, published = false) {
    const current = ++epoch;
    reset();
    status('Checking evidence','Validating the coordinates and transaction receipts.','waiting');
    try {
      const raw = await getManifest();
      if (current !== epoch) return;
      const run = proof.manifest(raw);
      if (published && run.mode === 'public-testnet') {
        const verified = proof.verify(run,raw.receipts);
        accept(verified,'offline');
        publishedRun = run;
        $('live-check').hidden = false;
        document.querySelector('[data-kind="absent"]').hidden = false;
        const beforeMarketLoad = reviewRevision;
        try {
          const response = await fetch('../evidence/market/public-context.json');
          if (!response.ok) throw Error();
          const packet = await response.json();
          if (current !== epoch) return;
          if (packet.provenance !== 'observed' || !ai.assess(verified.alert,packet).inferenceRan) throw Error();
          marketPacket = packet;
          document.querySelector('[data-kind="market"]').hidden = false;
          if (beforeMarketLoad === reviewRevision) assess('market');
          await enableLookup(current,new URLSearchParams(location.search).get('view') === 'lookup' || location.hash === '#lookup');
        } catch (error) {
          if (current === epoch) $('context-error').textContent = text('Archived market evidence could not be validated.');
        }
      } else if (run.mode === 'local-evm') {
        accept(proof.verify(run,raw.receipts),'local');
      } else {
        status('Checking public testnets','Requesting chain IDs, transaction receipts and block inclusion from three RPCs.','waiting');
        try {
          const {result} = await proof.fetchPublic(run,rpc,true);
          if (current === epoch) accept(result,'live');
        } catch (error) {
          if (current !== epoch) return;
          if (raw.receipts) { fallback = raw; $('snapshot').hidden = false; }
          throw error;
        }
      }
    } catch (error) {
      if (current === epoch) status('Evidence unverified',error.message || 'Receipt validation failed.','error');
    }
  }
  $('live-check').addEventListener('click',async () => {
    const current = epoch;
    if (!publishedRun) return;
    $('live-check').disabled = true;
    $('live-progress').textContent = text('Checking public testnets');
    try {
      const {result:canonical} = await proof.fetchPublic(publishedRun,rpc,true);
      if (current !== epoch) return;
      if (canonical.alert.evidenceId !== active.alert.evidenceId || canonical.alert.observedAt !== active.alert.observedAt ||
          canonical.alert.priceBps !== active.alert.priceBps || proof.roles.some(role => canonical.legs[role].blockHash !== active.legs[role].blockHash)) {
        throw Error('The canonical receipts differ from the displayed snapshot.');
      }
      active = canonical;
      currentMode = 'live'; status(...modes.live,'live');
      $('live-progress').textContent = '';
    } catch (error) {
      if (current === epoch) {
        currentMode = 'offline';
        status(...modes.offline,'offline');
        $('live-progress').textContent = text('Live check unavailable. The displayed receipts are the saved snapshot.') + ' ' + text(error.message);
      }
    } finally {
      if (current === epoch) $('live-check').disabled = false;
    }
  });
  for (const button of document.querySelectorAll('[data-answer]')) button.addEventListener('click',() => {
    if (!assessment || !active) return;
    ++reviewRevision;
    const {evidence,output} = assessment;
    const action = button.dataset.answer;
    const previous = decisions.get(evidence.kind);
    const saved = previous?.choice.action === action ? previous : {
      choice:handoff.deskDecision(action,evidence,output), at:new Date().toISOString(), rationale:''
    };
    decisions.set(evidence.kind,saved);
    showChoice(saved);
  });
  $('review-note').addEventListener('input',() => {
    const saved = assessment && decisions.get(assessment.evidence.kind);
    if (saved) {
      ++reviewRevision;
      saved.rationale = $('review-note').value.slice(0,280);
      $('print-note').textContent = saved.rationale;
    }
  });
  $('export-review').addEventListener('click',() => {
    if (!choice || !assessment || !active) return;
    const note = handoff.build({result:active, mode:currentMode, ...assessment, choice, decidedAtUtc:choiceAt,
      exportedAtUtc:new Date().toISOString(), language:lang, translate:text, rationale:decisions.get(assessment.evidence.kind).rationale.trim() || null});
    const url = URL.createObjectURL(new Blob([JSON.stringify(note,null,2) + '\n'],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pegpulse-' + active.alert.evidenceId.slice(2,14) + '-' + assessment.evidence.kind + '-' + choice.action + '.json';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  if (lang === 'zh') {
    for (const id of ['comparison-link','ai-review-link']) $(id).href = $(id).href.replace('README.md','README.zh-CN.md');
  }
  $('snapshot').addEventListener('click',() => {
    if (!fallback) return;
    try { accept(proof.verify(fallback,fallback.receipts),'offline'); }
    catch (error) { status('Snapshot failed validation',error.message,'error'); }
  });
  $('manifest-input').addEventListener('change',e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) load(() => readFile(file));
  });
  $('context-input').addEventListener('change',async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !active) return;
    const current = epoch;
    const request = ++reviewRevision;
    try {
      const packet = await readFile(file);
      if (epoch === current && reviewRevision === request) {
        decisions.delete('import');
        importedPacket = packet;
        assess('import',packet);
      }
    } catch (error) {
      if (epoch === current && reviewRevision === request) $('context-error').textContent = text('Context import failed. ' + error.message);
    }
  });
  for (const btn of scenarios) btn.addEventListener('click',() => { ++reviewRevision; assess(btn.dataset.kind); });
  $('return-context').addEventListener('click',() => { ++reviewRevision; assess(importedPacket ? 'import' : 'absent',importedPacket); });
  $('print').addEventListener('click',() => window.print());
  let expandedForPrint = [];
  window.addEventListener('beforeprint',() => {
    if (expandedForPrint.length) return;
    expandedForPrint = [...document.querySelectorAll('#trace details:not([open])')];
    expandedForPrint.forEach(node => { node.open = true; });
  });
  window.addEventListener('afterprint',() => {
    expandedForPrint.forEach(node => { node.open = false; });
    expandedForPrint = [];
  });
  async function initial() {
    const source = defaultSource;
    if (source === 'wallet') {
      const session = localStorage.getItem('reactive-track3-review');
      if (!session) throw Error('The deployment console has not exported a run in this browser. Load an evidence manifest or complete the wallet run.');
      return JSON.parse(session);
    }
    if (!['local','public','published'].includes(source)) throw Error('Unknown evidence source. Choose local, public or wallet.');
    const path = source !== 'local' ? '../evidence/public-run.json' : '../evidence/local-run.json';
    const response = await fetch(path,{cache:'no-store'});
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
      throw Error(source !== 'local' ? 'No public deployment manifest is available here yet. Load a signed run from the deployment console or import its evidence JSON.' : 'The local rehearsal file could not be loaded. Serve the project over HTTP or import the saved evidence JSON.');
    }
    return response.json();
  }
  load(initial,defaultSource === 'published');
})();
