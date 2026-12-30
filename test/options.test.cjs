const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp(fetch) {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const script = html.slice(html.indexOf('<script>') + 8, html.indexOf('\nload();'));
  const values = new Map();
  const fields = {};
  const context = vm.createContext({
    navigator: {},
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    },
    document: {
      addEventListener() {},
      getElementById: id => fields[id] || null,
      documentElement: { dataset: {} }
    },
    fetch,
    setTimeout,
    clearTimeout,
    console
  });
  vm.runInContext(script, context);
  vm.runInContext('render = () => {}; syncActiveContest = async () => {}; load(); S.tab = 2;', context);
  return { context, state: vm.runInContext('S', context), fields };
}

test('import adds only new scores for the selected contest and reports the count', async () => {
  const { context, state, fields } = createApp();
  fields['options-data'] = { value: 'Date,Host,Guest\n2026-01-02T18:00,51,49' };
  await context.doImport();
  assert.equal(state.pastGames.length, 1);
  assert.match(state.status, /Added 1 of 1 score/);

  fields['options-data'].value += '\n2026-01-03T18:00,52,48';
  await context.doImport();
  assert.equal(state.pastGames.length, 2);
  assert.match(state.status, /Added 1 of 2 scores/);

  fields['options-data'].value = 'Date,Other,People\n2026-01-04T18:00,53,47';
  await context.doImport();
  assert.equal(state.pastGames.length, 2);
  assert.match(state.status, /header must match/);
});

test('Host vs Guest cannot be erased even after scores exist', async () => {
  const { context, state, fields } = createApp();
  fields['options-data'] = { value: 'Date,Host,Guest\n2026-01-02T18:00,51,49' };
  await context.doImport();
  context.beginClearConfirmation();
  await context.performClearScores();
  assert.equal(state.pastGames.length, 1);
  assert.ok(state.contests['Host vs Guest']);
  assert.match(state.status, /cannot be erased/);
});

test('removing a contest selects the next contest and preserves the protected default', async () => {
  const { context, state } = createApp();
  context.switchContest(['One', 'Two']);
  context.switchContest(['Three', 'Four']);
  context.switchContest(['One', 'Two']);
  context.beginClearConfirmation();
  await context.performClearScores();
  assert.equal(state.names.join(' vs '), 'Three vs Four');
  assert.equal(state.contests['One vs Two'], undefined);
  assert.ok(state.contests['Host vs Guest']);
  assert.equal(state.status, 'Local contest erased.');
});

test('n135 clicking a contest opens filled details', () => {
  const { context, state } = createApp();
  context.switchContest(['One', 'Two']);
  state.theme = 'dark';
  state.style = 'qwirkle';
  state.target = 50;
  state.scorekeeperName = 'Sam';
  context.updateContest();
  context.handleContestChange(state.contestId);
  assert.equal(state.optionsDataMode, 'contest-details');
  assert.equal(state.names.join(' vs '), 'One vs Two');
});

test('n136 existing contest settings preserve names while new contest asks for names only', () => {
  const { context, state, fields } = createApp();
  context.switchContest(['One', 'Two']);
  context.handleContestChange(state.contestId);

  fields['contest-style'] = { value: 'scrabble' };
  fields['contest-dark'] = { checked: true };
  fields['contest-max'] = { value: '100' };
  fields['contest-scorer'] = { value: 'Sam' };
  context.saveContestDetails();

  assert.equal(state.names.join(' vs '), 'One vs Two');
  assert.equal(state.optionsDataMode, 'empty');
  assert.equal(state.scorekeeperName, 'Sam');

  context.beginPlayerEntry();
  assert.equal(state.optionsDataMode, 'new-contest');
  assert.deepEqual([...state.newNames], ['', '']);
});

test('n135 recent scores keep deletion controls on the last two games only', () => {
  const { context, state } = createApp();
  state.records = [
    { id: 1, type: 'score', who: 0, pts: 1 },
    { id: 2, type: 'score', who: 1, pts: 2 },
    { id: 3, type: 'score', who: 0, pts: 3 },
    { id: 4, type: 'score', who: 1, pts: 4 }
  ];
  state.scoreHistory = [
    { id: 'game:1', kind: 'game' },
    { id: 1, kind: 'score', points: 1 },
    { id: 'game:2', kind: 'game' },
    { id: 2, kind: 'score', points: 2 },
    { id: 'game:3', kind: 'game' },
    { id: 3, kind: 'score', points: 3 },
    { id: 4, kind: 'score', points: 4 }
  ];
  assert.equal(context.isScoreDeletable(state.scoreHistory[1]), false);
  assert.equal(context.isScoreDeletable(state.scoreHistory[3]), true);
  assert.equal(context.isScoreDeletable(state.scoreHistory[5]), true);
});

test('n116 disables Cloud Enable and Data Import until input exists', () => {
  const { context } = createApp();
  assert.equal(context.validCloudSheetName(''), false);
  assert.equal(context.validCloudSheetName('private-sheet'), true);
  assert.equal(context.dataHasScores('Date,Host,Guest'), false);
  assert.equal(context.dataHasScores('Date,Host,Guest\n2026-01-02T18:00,51,49'), true);
});

test('n117 enables Qwirkle mode and supports digit and trade entry', () => {
  const { context, state } = createApp();
  context.toggleQwirkle(true);
  assert.equal(state.qwirkle, true);
  assert.equal(state.target, 0);
  assert.match(context.domTile(), /qwirkle\.svg/);

  context.pressKey('8');
  assert.equal(state.scores[0], 8);
  assert.equal(state.display, '');
  assert.equal(state.qwirkleActivePlayer, 1);
  context.pressKey('0');
  context.pressKey('0');
  assert.equal(state.qwirkleActivePlayer, 0);
  context.pressKey('0');
  context.pressKey('1');
  context.pressKey('1');
  assert.equal(state.scores[0], 19);
  assert.equal(state.display, '');
  assert.equal(state.qwirkleAwaitSecondDigit, false);
});

test('n122 Dominoes deletes ordinary scores singly and final game scores with subsequent rows', () => {
  const { context, state } = createApp();
  context.tapPlayer(0, { detail: 1 });
  state.display = '3';
  context.tapPlayer(0, { detail: 1 });
  state.display = '5';
  context.tapPlayer(1, { detail: 1 });

  const firstId = state.records[0].id;
  context.deleteRecord(firstId);
  assert.equal(state.records.length, 1);
  assert.equal(state.scores[0], 0);
  assert.equal(state.scores[1], 5);

  state.target = 5;
  state.pendingWin = true;
  context.callDomino();
  assert.ok(state.records.some(record => record.id === state.deletableFinalScoreId));
  context.deleteRecord(state.deletableFinalScoreId);
  assert.equal(state.records.length, 0);
});

test('n123 Qwirkle alternates automatically and overloads 0 for two-digit scores', () => {
  const { context, state } = createApp();
  context.toggleQwirkle(true);
  assert.equal(state.qwirkleActivePlayer, 0);
  context.pressKey('7');
  assert.equal(state.scores[0], 7);
  assert.equal(state.qwirkleActivePlayer, 1);
  context.pressKey('8');
  assert.equal(state.scores[1], 8);
  assert.equal(state.qwirkleActivePlayer, 0);

  context.pressKey('0');
  context.pressKey('1');
  context.pressKey('1');
  assert.equal(state.scores[0], 18);
  assert.equal(state.qwirkleActivePlayer, 1);

  context.pressKey('0');
  context.pressKey('0');
  assert.equal(state.qwirkleActivePlayer, 0);
});

test('n122 deletes an ordinary Dominoes score without removing subsequent scores', () => {
  const { context, state } = createApp();
  context.tapPlayer(0, { detail: 1 });
  state.display = '3';
  context.tapPlayer(0, { detail: 1 });
  state.display = '5';
  context.tapPlayer(1, { detail: 1 });

  assert.ok(state.records.length >= 2);
  const firstId = state.records[0].id;
  context.deleteRecord(firstId);
  assert.equal(state.records.length, 1);
  assert.equal(state.scores[0], 0);
  assert.equal(state.scores[1], 5);
});

test('n123 preserves Qwirkle recent-score history across games', () => {
  const { context, state } = createApp();
  context.toggleQwirkle(true);
  context.pressKey('0');
  context.pressKey('1');
  context.pressKey('1');
  assert.equal(state.scores[0], 11);
  context.callDomino();
  assert.equal(state.phase, 'end');
  assert.ok(state.scoreHistory.some(entry => entry.kind === 'score' && entry.points === 11));

  context.pressKey('7');
  assert.equal(state.scores[0], 7);
  context.tapPlayer(1, { detail: 1 });
  assert.equal(state.scores[1], 0);
  assert.ok(state.records.some(record => record.type === 'score'));
});

test('cloud settings create or link a matching sheet and reject mismatched sheets', async () => {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    const sheet = new URL(url).searchParams.get('sheet');
    let result;
    if (options.method === 'POST') {
      result = { status: 'success', names: ['Host', 'Guest'] };
    } else if (sheet === 'new-sheet') {
      result = { status: 'error', message: 'Error: Sheet not found' };
    } else if (sheet === 'wrong-sheet') {
      result = { status: 'success', names: ['Other', 'Players'], games: [] };
    } else {
      result = { status: 'success', names: ['Host', 'Guest'], games: [] };
    }
    return { ok: true, json: async () => result };
  };
  const { context, state } = createApp(fetch);
  state.cloudSheetName = 'new-sheet';
  state.cloudScorekeeper = 'Sam';
  await context.saveCloudSettings(true);
  assert.equal(state.backupEnabled, true);
  assert.equal(state.scorekeeperName, 'Sam');
  assert.equal(calls.filter(call => call.options.method === 'POST').length, 1);

  state.cloudSheetName = 'existing-sheet';
  await context.saveCloudSettings();
  assert.equal(context.getBackupConfig().sheetName, 'existing-sheet');
  assert.equal(calls.filter(call => call.options.method === 'POST').length, 1);

  state.cloudSheetName = 'wrong-sheet';
  await context.saveCloudSettings();
  assert.equal(context.getBackupConfig().sheetName, 'existing-sheet');
  assert.match(state.status, /Player names do not match/);
});

test('cloud scorekeeper defaults to player one and is saved with local settings', async () => {
  const calls = [];
  const { context, state } = createApp(async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      json: async () => ({ status: 'success', names: ['Host', 'Guest'], games: [] })
    };
  });
  state.cloudSheetName = 'existing-sheet';
  state.cloudScorekeeper = '';

  await context.saveCloudSettings(true);

  assert.equal(context.getBackupConfig().scorekeeper, 'Host');
  assert.equal(state.scorekeeperName, 'Host');
  assert.equal(calls.filter(call => call.options?.method === 'POST').length, 0);
});

test('cloud upload failure retains scores for retry', async () => {
  const { context, state } = createApp(async () => { throw new Error('offline'); });
  context.setBackupConfig('Host vs Guest', { sheetName: 'test-sheet', enabled: true });
  const result = await context.appendContestDataToCloud(
    [{ date: '2026-01-02T18:00', scores: [51, 49] }], state.names
  );
  assert.equal(result.ok, false);
  assert.equal(context.readPendingGames().length, 1);
  assert.equal(state.cloudSyncDiagnostic.operation, 'upload imported scores');
  assert.match(state.cloudSyncDiagnostic.message, /offline/);
});

test('cloud sync diagnostics include the failing request but redact the backup ID', async () => {
  const { context, state } = createApp(async () => ({
    ok: false,
    status: 403,
    json: async () => ({ status: 'error', message: 'Access denied for private-backup' })
  }));
  context.setBackupConfig('Host vs Guest', { sheetName: 'private-backup', enabled: true });

  await context.syncContestFromCloud(state.names);

  assert.equal(state.cloudSyncDiagnostic.operation, 'download cloud scores');
  assert.equal(state.cloudSyncDiagnostic.httpStatus, 403);
  assert.match(state.status, /HTTP 403/);
  assert.doesNotMatch(JSON.stringify(state.cloudSyncDiagnostic), /private-backup/);
});

test('startup cloud work waits until after a paint and a queued task', () => {
  const { context, state } = createApp();
  const frames = [];
  const tasks = [];
  const calls = [];
  context.requestAnimationFrame = callback => frames.push(callback);
  context.setTimeout = callback => tasks.push(callback);
  context.fetchScriptVersion = () => calls.push('version');
  context.syncActiveContest = () => calls.push('sync');
  vm.runInContext('startupVersionCheck = true', context);
  state.backupEnabled = true;

  context.scheduleStartupCloudWork();
  assert.deepEqual(calls, []);
  frames.shift()();
  assert.deepEqual(calls, []);
  tasks.shift()();
  assert.deepEqual(calls, ['version', 'sync']);
});
