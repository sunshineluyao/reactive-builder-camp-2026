// SPDX-License-Identifier: MIT
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const agent = require('../review/lookup.js');
const dir = path.resolve(__dirname,'../evidence/market');
const load = name => JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const alert = load('public-assessment.json').alert;
const packet = load('public-context.json');
const index = load('lookup/index.json');
const archive = (name, local) => {
  assert.equal(local,true);
  return fs.readFileSync(path.join(dir,'lookup',name),'utf8');
};
const noRead = () => assert.fail('No source read was authorized');

test('each masked price causes exactly one verified read and reaches the published decision',async () => {
  for (const [pair,file,micros] of [['USDC/USD','bitstamp-usdc-usd.json',999870],['USDT/USD','coinbase-usdt-usd.json',998720]]) {
    const trial = agent.create(alert,packet,pair,1,false);
    const reads = [];
    assert.equal(trial.audit.before.inferenceRan,false);
    await agent.run(trial,index,(name,local) => { reads.push(name); return archive(name,local); });
    await agent.run(trial,index,noRead);
    assert.deepEqual(reads,[file]);
    assert.equal(trial.audit.request.observation.usdMicros,micros);
    assert.equal(trial.audit.request.observation.observedAt,alert.observedAt-12);
    assert.equal(trial.audit.request.verifiedSha256,index.sources[pair].sha256);
    assert.equal(trial.audit.after.decision,'observe');
    assert.equal(trial.audit.used,1);
  }
});

test('one read with both prices masked leaves the other observation to the reviewer',async () => {
  const trial = agent.create(alert,packet,'both',1,false);
  await agent.run(trial,index,archive);
  assert.equal(trial.audit.request.reasonCode,'base');
  assert.deepEqual(trial.audit.unresolved,['USDT/USD']);
  assert.equal(trial.audit.after.inferenceRan,false);
  const rising = agent.create({...alert,priceBps:10070},packet,'both',1,false);
  await agent.run(rising,index,archive);
  assert.equal(rising.audit.request.pair,'USDT/USD');
});

test('zero budget, a complete packet and an in-band quote spend no reads',async () => {
  for (const [trial,expected] of [[agent.create(alert,packet,'both',0,false),'no_budget'],
    [agent.create(alert,packet,'neither',1,false),'no_lookup_needed'],
    [agent.create({...alert,priceBps:9950},packet,'both',1,false),'no_lookup_needed']]) {
    await agent.run(trial,index,noRead);
    assert.equal(trial.audit.outcome,expected);
    assert.equal(trial.audit.used,0);
    assert.equal(trial.audit.request,null);
  }
});

test('unavailable sources, checksum changes and simulated outages cannot restore masked prices',async () => {
  for (const [outage,read,expected] of [[true,noRead,'simulated_outage'],[false,() => {throw Error('network');},'source_unavailable'],
    [false,() => '[]','checksum_mismatch']]) {
    const trial = agent.create(alert,packet,'USDC/USD',1,outage);
    await agent.run(trial,index,read);
    assert.equal(trial.audit.outcome,expected);
    assert.equal(trial.audit.used,1);
    assert.equal(trial.audit.after.score,null);
    assert.equal(trial.context.references['USDC/USD'],undefined);
    assert.deepEqual(trial.audit.unresolved,['USDC/USD']);
  }
});

test('direct mode contacts only the chosen fixed historical URL and records its response digest',async () => {
  const trial = agent.create(alert,packet,'USDT/USD',1,false,'exchange');
  await agent.run(trial,index,(url,local) => {
    assert.equal(url,index.sources['USDT/USD'].url);
    assert.equal(local,false);
    return archive('coinbase-usdt-usd.json',true);
  });
  assert.equal(trial.audit.outcome,'recovered');
  assert.equal(trial.audit.request.verifiedSha256,null);
  assert.equal(trial.audit.request.responseSha256,index.sources['USDT/USD'].sha256);
});

test('time, traded volume and conflicting close checks apply to provider responses',() => {
  const t=1800000012,start=t-72;
  const row=(time,p=1,v=1) => [time,p,p,p,p,v];
  assert.deepEqual(agent.closeAtEvent('USDT/USD',[row(start-60,.999),row(start,1.005),row(start+60,2)],t),
    {observedAt:t-12,usdMicros:1005000});
  assert.throws(() => agent.closeAtEvent('USDT/USD',[row(start,1,0),row(start-300),row(start+60)],t),/no_eligible_close/);
  assert.throws(() => agent.closeAtEvent('USDT/USD',[row(start,1),row(start,1.1)],t),/invalid_archive/);
  assert.throws(() => agent.closeAtEvent('USDC/USD',{data:{pair:'USDT/USD',ohlc:[]}},t),/invalid_archive/);
});

test('one in-flight request consumes the slot immediately, and a mismatched archive cannot be read',async () => {
  const trial=agent.create(alert,packet,'USDC/USD',1,false);
  let finish;
  const pending=agent.run(trial,index,() => new Promise(resolve=>{finish=resolve;}));
  assert.equal(trial.audit.outcome,'pending');
  await agent.run(trial,index,noRead);
  finish(archive('bitstamp-usdc-usd.json',true));
  await pending;
  assert.equal(trial.audit.used,1);
  for (const wrong of [{...index,alertId:'wrong'},
    {...index,sources:{...index.sources,'USDC/USD':{...index.sources['USDC/USD'],url:'https://www.bitstamp.net/unrelated'}}}]) {
    const next=agent.create(alert,packet,'USDC/USD',1,false);
    await agent.run(next,wrong,noRead);
    assert.equal(next.audit.outcome,'invalid_index');
  }
});
