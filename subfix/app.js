import { startApp } from './vendor/engine.js';
import { parse, shift, linear, syncPoints, clean, toSrt, toVtt, toTxt, stamp, ms } from './src/parse.js';
const T = {
  en: { drop: 'Drop subtitle files (.srt, .vtt, .sbv, .ass) here', sub: 'Fix subtitles that are early, late or drift: shift, sync by two lines or change frame rate, remove [sound] notes and tags, and convert between SRT, WebVTT and text.', hint: 'Several files can be opened at once; the same fix can be saved for all of them.', tag: 'Subtitle text is decoded with the right character set (UTF-8, Windows code pages, Shift_JIS…).', files: 'Files', cues: 'Lines', file: 'File', fix: 'Fix', shiftL: 'Shift by (seconds, minus = earlier)', fps: 'Frame rate', fpsNone: 'no change', sync: 'Sync by two lines', line: 'line', at: 'should start at', hi: 'Remove [sound], (notes), ♪ and SPEAKER:', tags: 'Remove <i> and {\\…} tags', overlaps: 'Fix overlapping lines', minDur: 'Make lines last at least (s)', apply: 'Apply', reset: 'Start over', srt: 'This file as SRT (.srt)', vtt: 'This file as WebVTT (.vtt)', txt: 'Just the text (.txt)', allSrt: 'Every file with the same fix, as SRT (.zip)', allVtt: 'Every file with the same fix, as WebVTT (.zip)', start: 'Start', end: 'End', text: 'Text', done: 'Applied. Save when ready.', format: 'Format',
    freeNote: 'Free version: every fix, saving one file at a time. The full version saves the same fix for every open file at once.', proTitle: 'Subfix full version', proBody: 'Apply the same fix to every open subtitle file and save them all at once as SRT or WebVTT.' },
  ja: { drop: '字幕のファイル（.srt・.vtt・.sbv・.ass）をここにドラッグ', sub: '早い・遅い・だんだんずれる字幕を直します。時間をずらす、2 行で合わせる、フレームレートを変える、[効果音] やタグを消す、SRT・WebVTT・テキストに変換する、ができます。', hint: '複数のファイルをまとめて開き、同じ直しをすべてに当てて保存できます。', tag: '字幕の文字は正しい文字コード（UTF-8・Shift_JIS・Windows のコードページなど）で読みます。', files: 'ファイル', cues: '行', file: 'ファイル', fix: '直す', shiftL: 'ずらす秒数（マイナスで早める）', fps: 'フレームレート', fpsNone: '変えない', sync: '2 行で合わせる', line: '行', at: 'の開始を', hi: '[効果音]・(注)・♪・話者名: を消す', tags: '<i> や {\\…} のタグを消す', overlaps: '重なった行を直す', minDur: '1 行の表示を最低（秒）にする', apply: '当てる', reset: '元に戻す', srt: 'このファイルを SRT で（.srt）', vtt: 'このファイルを WebVTT で（.vtt）', txt: '文字だけ（.txt）', allSrt: 'すべてのファイルに同じ直しを当てて SRT で（.zip）', allVtt: 'すべてのファイルに同じ直しを当てて WebVTT で（.zip）', start: '開始', end: '終了', text: '字幕', done: '当てました。保存できます。', format: '形式',
    freeNote: '無料版では、すべての直しを使えて、1 ファイルずつ保存できます。完全版では、開いたすべてのファイルに同じ直しを当ててまとめて保存できます。', proTitle: 'Subfix 完全版', proBody: '開いたすべての字幕ファイルに同じ直しを当て、SRT や WebVTT でまとめて保存できます。' },
};
const FPS = [['', 1], ['23.976 → 25', 23.976 / 25], ['25 → 23.976', 25 / 23.976], ['24 → 25', 24 / 25], ['25 → 24', 25 / 24], ['23.976 → 24', 23.976 / 24], ['24 → 23.976', 24 / 23.976], ['29.97 → 25', 29.97 / 25], ['25 → 29.97', 25 / 29.97]];
startApp({ key: 'subfix', name: 'Subfix', version: '1.0.0', storeId: '9MVB8KNFHP6R', live: false, T,
  async parse(list, { t }) {
    const subs = await parse(list); if (!subs) return null;
    subs.sort((a, b) => b.cues.length - a.cues.length);
    const S = { sel: 0, ops: [], out: subs.map((s) => s.cues) };
    const applyOps = (cues) => S.ops.reduce((c, op) => op(c), cues);
    const render = (box, ctx) => {
      const { el, save, zipSave, toast, lock } = ctx;
      const cur = () => S.out[S.sel]; const s0 = subs[S.sel];
      const base = s0.name.replace(/\.[^.]+$/, '');
      const num = (v, step = 0.1) => el('input', { class: 'dv-in', type: 'number', step, value: v, style: 'width:110px' });
      const shiftIn = num(0); const fpsSel = el('select', { class: 'dv-in' }, ...FPS.map(([l], i) => el('option', { value: i }, l || t('fpsNone'))));
      const l1 = num(1, 1), t1 = el('input', { class: 'dv-in', value: stamp(cur()[0]?.start || 0), style: 'width:130px' }), l2 = num(Math.max(1, cur().length), 1), t2 = el('input', { class: 'dv-in', value: stamp(cur().at(-1)?.start || 0), style: 'width:130px' });
      const cb = (k, on) => { const c = el('input', { type: 'checkbox' }); c.checked = on; return [c, el('label', { style: 'margin-right:14px' }, c, ' ', t(k))]; };
      const [hi, hiL] = cb('hi', false), [tg, tgL] = cb('tags', false), [ov, ovL] = cb('overlaps', false); const minIn = num(0);
      const apply = () => {
        const ops = []; const d = Math.round(+shiftIn.value * 1000); const f = FPS[+fpsSel.value][1];
        if (+fpsSel.value) ops.push((c) => linear(c, f));
        if (d) ops.push((c) => shift(c, d));
        const a = +l1.value - 1, b = +l2.value - 1, A = ms(t1.value), Bt = ms(t2.value);
        if (!isNaN(A) && !isNaN(Bt) && (A !== S.out[S.sel][a]?.start || Bt !== S.out[S.sel][b]?.start)) ops.push((c) => (c[a] && c[b] ? syncPoints(c, a, A, b, Bt) : c));
        if (hi.checked || tg.checked || ov.checked || +minIn.value) ops.push((c) => clean(c, { hi: hi.checked, tags: tg.checked, overlaps: ov.checked, minMs: Math.round(+minIn.value * 1000) }));
        S.ops.push(...ops); S.out = subs.map((s) => applyOps(s.cues)); toast(t('done')); draw();
      };
      const saveAll = (fmt) => lock(() => zipSave(`Subfix ${fmt.toUpperCase()}.zip`, subs.map((s, i) => [s.name.replace(/\.[^.]+$/, '') + '.' + fmt, fmt === 'srt' ? toSrt(S.out[i]) : toVtt(S.out[i])])));
      const menu = ctx.saveBtn([[t('srt'), '', () => save(base + '.srt', toSrt(cur()))], [t('vtt'), '', () => save(base + '.vtt', toVtt(cur()))], [t('txt'), '', () => save(base + '.txt', toTxt(cur()))], [t('allSrt'), '', saveAll('srt'), !ctx.full()], [t('allVtt'), '', saveAll('vtt'), !ctx.full()]]);
      const fileSel = el('select', { class: 'dv-in', onchange: (e) => { S.sel = +e.target.value; draw(); } }, ...subs.map((s, i) => el('option', { value: i, selected: i === S.sel }, `${s.name} (${s.format.toUpperCase()}, ${S.out[i].length})`)));
      const table = el('table', { class: 'dv-t' }, el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, t('start')), el('th', {}, t('end')), el('th', {}, t('text')))), el('tbody', {}, ...cur().slice(0, 400).map((c, i) => el('tr', {}, el('td', { class: 'num' }, String(i + 1)), el('td', {}, stamp(c.start)), el('td', {}, stamp(c.end)), el('td', { class: 'wrap' }, c.text)))));
      box.replaceChildren(
        el('div', { class: 'dv-top' }, fileSel, el('span', { class: 'sep' }), menu),
        el('div', { class: 'dv-card', style: 'margin:10px 0;padding:12px;display:grid;gap:10px' },
          el('div', {}, el('b', {}, t('shiftL')), ' ', shiftIn, '   ', el('b', {}, t('fps')), ' ', fpsSel),
          el('div', {}, el('b', {}, t('sync')), ' ', t('line'), ' ', l1, ' ', t('at'), ' ', t1, ' · ', t('line'), ' ', l2, ' ', t('at'), ' ', t2),
          el('div', {}, hiL, tgL, ovL, el('b', {}, t('minDur')), ' ', minIn),
          el('div', {}, el('button', { class: 'btn primary', onclick: apply }, t('apply')), ' ', el('button', { class: 'btn', onclick: () => { S.ops = []; S.out = subs.map((s) => s.cues); draw(); } }, t('reset')))),
        el('div', { class: 'dv-scroll' }, table));
      function draw() { render(box, ctx); }
    };
    return { title: `${subs.length} ${t('files').toLowerCase()} · ${subs.reduce((a, s) => a + s.cues.length, 0)} ${t('cues').toLowerCase()}`, sections: [{ kind: 'custom', title: t('fix'), render: (box, ctx) => render(box, ctx) }], state: S };
  } });
