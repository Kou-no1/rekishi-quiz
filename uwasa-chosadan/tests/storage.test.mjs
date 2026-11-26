import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {makeReport, newDraft} from '../js/core.js';
import {fresh, mergeChanges, restore} from '../js/storage.js';

const cases = JSON.parse(await readFile(new URL('../data/cases.json', import.meta.url), 'utf8'));
const roundTrip = value => restore(JSON.stringify(value), cases);

test('new and legacy profiles show readings by default and retain other preferences', () => {
  assert.equal(fresh().settings.reading, true);
  const legacy = {version: 1, settings: {light: true, sound: true, reading: false}, drafts: {}, records: {}};
  assert.deepEqual(roundTrip(legacy).settings, {light: true, reading: true, readingChosen: false, sound: true});
  for (const input of [undefined, null, '', '{', '[]', 'null', '{"version":999}']) {
    assert.deepEqual(restore(input, cases), fresh());
  }
});

test('explicit preference persists in both directions', () => {
  const store = fresh();
  for (const reading of [false, true]) {
    store.settings.reading = reading;
    store.settings.readingChosen = true;
    assert.deepEqual(roundTrip(store).settings, store.settings);
  }
});

test('one damaged report or draft does not erase healthy records', () => {
  const c = cases[0];
  const d = Object.assign(newDraft(c.id), {
    first: 1, confidence: 1, verdict: c.correctVerdict, seen: c.validEvidenceCombinations[0],
    evidence: c.validEvidenceCombinations[0], reason: c.reasoningOptions.findIndex(o => o.correct),
    action: c.actionOptions.findIndex(o => o.correct), stage: 'done'
  });
  const store = fresh();
  store.records[c.id] = makeReport(c, d);
  store.drafts[c.id] = d;
  store.records[2] = {caseId: 2, score: {total: 100}};
  store.drafts[2] = {...newDraft(2), stage: 'done'};
  const next = roundTrip(store);
  assert.equal(next.records[1].score.total, 100);
  assert.equal(next.drafts[1].stage, 'done');
  assert.equal(next.records[2], undefined);
  assert.equal(next.drafts[2], undefined);
});

test('restored evidence and card links reference only valid saved materials', () => {
  const store = fresh();
  store.drafts[1] = {
    ...newDraft(1), stage: 'active', tab: 'board', first: 3, confidence: 2, seen: ['A','B','A','bogus'],
    cards: [{id:'A',type:0}, {id:'A',type:1}, {id:'B',type:2}, {id:'C',type:0}],
    evidence: ['C','B','B'], links: [['A','B'], ['A','A'], ['A','C'], null], scroll: {board:-4}
  };
  const d = roundTrip(store).drafts[1];
  assert.deepEqual(d.seen,['A','B']);
  assert.deepEqual(d.cards,[{id:'A',type:0},{id:'B',type:2}]);
  assert.deepEqual(d.evidence,['B']);
  assert.deepEqual(d.links,[['A','B']]);
  assert.equal(d.scroll.board,0);
});

test('merging a stale tab preserves independent settings, case edits and completed-report deletion', () => {
  const baseline = fresh();
  baseline.drafts[1] = newDraft(1);
  baseline.records[3] = {caseId:3};
  const current = structuredClone(baseline);
  const otherTab = structuredClone(baseline);
  current.settings.readingChosen = true;
  current.settings.reading = false;
  current.drafts[1].first = 3;
  delete current.records[3];
  otherTab.settings.light = true;
  otherTab.drafts[2] = {...newDraft(2),first:1};
  otherTab.records[4] = {caseId:4};
  const merged = mergeChanges(baseline,current,otherTab);
  assert.deepEqual(merged.settings,{readingChosen:true,reading:false,light:true,sound:false});
  assert.equal(merged.drafts[1].first,3);
  assert.equal(merged.drafts[2].first,1);
  assert.deepEqual(merged.records,{4:{caseId:4}});
});
