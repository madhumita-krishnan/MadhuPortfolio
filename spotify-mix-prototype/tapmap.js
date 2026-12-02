// Every screen is Madhu's exact Figma frame, exported as SVG. Nothing is redrawn.
// Tap areas are [x, y, w, h] on the 360 × 783 frame.
const BACK = 'back';
const T = {};                     // slug -> { taps: [[x,y,w,h,target]], swipeUp, swipeDown, auto: [ms, target] }
const tap = (slug, list, extra = {}) => (T[slug] = { taps: list, ...extra });

// ---------- Main flow ----------
tap('1-playlist-view', [
  [88, 434, 68, 32, '2-pre-mix-toast'],              // Mix
]);
tap('2-pre-mix-toast', [
  [92, 634, 180, 54, '3a-pressed-smart-reorder-toast-v2'], // Smart Reorder
  [120, 702, 120, 36, '3b-edit-manually-pop-up'],          // Edit Manually
  [0, 0, 360, 470, 'mix-pre'],                         // tap above the sheet: close it, keep the mix
]);
tap('3a-pressed-smart-reorder-toast-v2', [
  [104, 634, 152, 54, '4a-listen-scroll'],           // Start listening
  [120, 702, 120, 36, '4b-review-pop-up'],           // Review
  [0, 0, 360, 470, '4a-listen-scroll'],              // tap above the sheet: close it, the songs are already reordered
]);
// Cancel (her 1 Dec ask): goes to the same playlist Save goes to, with nothing saved ('cancel-home' = the playlist you were on)
tap('3b-edit-manually-pop-up', [
  [0, 92, 70, 34, 'cancel-home'],                    // Cancel
  [290, 92, 70, 34, '4b-listen-scroll'],             // Save
  [155, 704, 185, 30, 'info'],                       // How does this actually work?
  [310, 608, 44, 40, '3b-edit-manually'],            // close
  // the list scrolls under her card (her 1 Dec evening), with the same taps as Edit Playlist
  ...[292, 416, 664].map(y => [150, y, 160, 42, `3-bridge-song@e${(y - 292) / 124}`]),
  ...[541, 789, 913, 1161, 1409, 1533].map(y => [130, y, 102, 41, `5-mix-screen@e${(y - 293) / 124}`]),
  ...[1037, 1285].map(y => [150, y, 160, 42, `3-bridge-song@e${(y - 293) / 124}`]),
]);
tap('3b-edit-plain', [                             // plain Edit Playlist (unmixed): Cancel and Save both back to the playlist
  [0, 92, 70, 34, 'cancel-home'],
  [290, 92, 70, 34, 'plain-save'],                 // Save keeps the order she dragged (her 1 Dec)
]);
tap('3b-edit-manually', [
  [0, 92, 70, 34, 'cancel-home'],                    // Cancel
  [290, 92, 70, 34, '4b-listen-scroll'],             // Save
  // Smart Reorder here is greyed out in her frame (it was the first thing pressed), so it does nothing
  ...[292, 416, 664].map(y => [150, y, 160, 42, `3-bridge-song@e${(y - 292) / 124}`]),   // Add bridge song, with its pair
  // Auto chips and hard-blend chips further down her list (her Figma links; the list scrolls)
  ...[541, 789, 913, 1161, 1409, 1533].map(y => [130, y, 102, 41, `5-mix-screen@e${(y - 293) / 124}`]),
  ...[1037, 1285].map(y => [150, y, 160, 42, `3-bridge-song@e${(y - 293) / 124}`]),
]);
// Auto chips, from her Figma links: the first pair opens s1. 5. Mix screen, the rest open 5. Mix screen
const AUTO_REVIEW = [[130, 293, 102, 41, 's1-5-mix-screen@r0'], ...[417, 541, 665, 789, 1037, 1161, 1285, 1409, 1533].map(y => [130, y, 102, 41, `5-mix-screen@r${Math.round((y - 293) / 124)}`])];
tap('4b-review-pop-up', [
  [0, 92, 70, 34, 'cancel-home'],
  [290, 92, 70, 34, '4b-listen-scroll'],
  [155, 704, 185, 30, 'info'],
  ...AUTO_REVIEW,                                     // the list scrolls under her card
  [310, 608, 44, 40, '4b-review'],
]);
tap('4b-review', [
  [0, 92, 70, 34, 'cancel-home'],
  [290, 92, 70, 34, '4b-listen-scroll'],
  ...AUTO_REVIEW,
]);
tap('4a-listen-scroll', [
  [298, 376, 54, 54, '4b-listen-scroll'],            // pause
  [306, 656, 44, 44, '4b-listen-scroll'],            // mini player pause
  [88, 434, 68, 32, '1-playlist-view'],              // Mix again: un-mix
  [126, 550, 112, 36, 's1-5-mix-screen'],            // Auto transition
  [0, 50, 60, 44, BACK],
], { swipeUp: 'scroll-continues' });
tap('4b-listen-scroll', [
  [298, 376, 54, 54, '4a-listen-scroll'],            // play
  [306, 656, 44, 44, '4a-listen-scroll'],            // mini player play
  [88, 434, 68, 32, '1-playlist-view'],              // Mix again: un-mix
  [126, 550, 112, 36, 's1-5-mix-screen'],
  [0, 50, 60, 44, BACK],
], { swipeUp: 'pause' });
tap('scroll-continues', [
  [298, 68, 54, 54, 'pause'],
  [306, 656, 44, 44, 'pause'],
  [126, 228, 112, 36, 's1-5-mix-screen'],
  [126, 352, 112, 36, '5-mix-screen'],
  [126, 476, 112, 36, '5-mix-screen'],
  [126, 600, 112, 36, '5-mix-screen'],
], { swipeDown: '4a-listen-scroll' });
tap('pause', [
  [298, 68, 54, 54, 'scroll-continues'],
  [306, 656, 44, 44, 'scroll-continues'],
  [126, 228, 112, 36, 's1-5-mix-screen'],
  [126, 352, 112, 36, '5-mix-screen'],
  [126, 476, 112, 36, '5-mix-screen'],
  [126, 600, 112, 36, '5-mix-screen'],
], { swipeDown: '4b-listen-scroll' });
tap('info', [[312, 64, 40, 40, BACK]]);

// ---------- Edit transition (two pairs of songs) ----------
const PRESETS = [['', 6, 72], ['fade', 84, 72], ['rise', 162, 72], ['blend', 238, 76], ['wave', 318, 42]];
function mixScreens(prefix, bridgeStart, savedTop, savedAuto) {
  const mix = p => `${prefix}5-mix-screen${p ? '-' + p : ''}`;
  for (const [p] of PRESETS) {
    tap(mix(p), [
      [0, 54, 54, 40, BACK],
      [292, 54, 68, 40, p ? `${savedTop}${p}` : savedAuto],  // Save
      [132, 456, 96, 34, `${prefix}5b-bars-mix-screen`],             // 4 bars
      ...PRESETS.map(([q, x, w]) => [x, 578, w, 40, mix(q)]),         // presets
      [10, 630, 340, 56, bridgeStart],                                // Add a bridge song
      [10, 698, 340, 46, `${prefix}6b-advanced-controls`],            // Advanced controls
    ]);
  }
  tap(`${prefix}5b-bars-mix-screen`, [[0, 0, 360, 640, BACK], [6, 672, 348, 48, BACK]]);
  tap(`${prefix}6b-advanced-controls`, [[0, 30, 76, 40, 'cancel-home'], [284, 30, 76, 40, `${savedTop}custom`]]);
}
mixScreens('', '1-bridge-song', '', 'pause');          // To Zion → Shea Butter Baby
mixScreens('s1-', 's1-bridge-song', 's1-', '4b-listen-scroll');   // Run Your Mouth → No.1

// Saved transitions: playlist showing the new chip; tapping the chip reopens it.
for (const p of ['fade', 'rise', 'blend', 'wave', 'custom']) {
  const back = p === 'custom' ? '6b-advanced-controls' : `5-mix-screen-${p}`;
  tap(p, [[126, 378, 112, 36, back], [298, 68, 54, 54, 'scroll-continues'], [306, 656, 44, 44, 'scroll-continues']]);
  const s1back = p === 'custom' ? 's1-6b-advanced-controls' : `s1-5-mix-screen-${p}`;
  tap(`s1-${p}`, [[126, 550, 112, 36, s1back], [298, 376, 54, 54, '4a-listen-scroll'], [306, 656, 44, 44, '4a-listen-scroll']]);
}

// ---------- Add a bridge song ----------
// Each set: pick a song → Intro / Outro preview plays → + adds it.
function bridgeSet(start, row, s, home) {
  // Song list (sheet low): rows centred at y 468 / 544. Chosen song (sheet raised): row at 405 / 475,
  // Intro + Outro buttons right under it.
  const listY = row === 1 ? 468 : 544;
  const plusY = row === 1 ? 405 : 475;
  const ioY = row === 1 ? 450 : 522;
  const common = [[0, 58, 70, 34, 'bridge-cancel'], [290, 58, 70, 34, 'bridge-save']];  // Cancel and Save both go to the playlist (Cancel saves nothing)
  const io = [[12, ioY, 166, 46, s.introA], [182, ioY, 166, 46, s.outroA]];
  const plus = to => [306, plusY - 24, 50, 48, to];
  tap(s.selected, [...common, ...io, plus(s.added)]);
  const stopIntro = [[12, ioY, 166, 46, s.selected], io[1]], stopOutro = [io[0], [182, ioY, 166, 46, s.selected]];
  // + works the whole time a preview plays (her Figma links it from the second frame on; the first is the same screen)
  tap(s.introA, [...common, ...stopIntro, plus(s.added)], { auto: [2400, s.introB] });
  tap(s.outroA, [...common, ...stopOutro, plus(s.added)], { auto: [2400, s.outroB] });
  tap(s.introB, [...common, ...stopIntro, plus(s.added)]);
  tap(s.outroB, [...common, ...stopOutro, plus(s.added)]);
  tap(s.selectedPlus, [...common, ...io, plus(s.added)]);
  tap(s.added, [...common, [0, listY - 30, 296, 60, s.selectedPlus]]);
  return [0, listY - 30, 296, 60, s.selected];
}
const set = (n, a, b) => ({ selected: `${n}-bridge-song-selected`, selectedPlus: `${n}-bridge-song-selected-1`,
  introA: `${n}-bridge-song-intro-${a}`, introB: `${n}-bridge-song-intro-${a + 1}`,
  outroA: `${n}-bridge-song-outro-${a}`, outroB: `${n}-bridge-song-outro-${a + 1}` });
const c = h => [[0, 58, 70, 34, 'bridge-cancel'], [290, 58, 70, 34, 'bridge-save']];
tap('1-bridge-song', [...c('5-mix-screen'),
  bridgeSet('1-bridge-song', 1, { ...set(1, 1), added: '1-bridge-song-1' }, '5-mix-screen'),
  bridgeSet('1-bridge-song', 2, { ...set(2, 3), added: '2-bridge-song' }, '5-mix-screen')]);
tap('3-bridge-song', [...c('3b-edit-manually'),
  bridgeSet('3-bridge-song', 1, { ...set(3, 3), added: '3-bridge-song-1' }, '3b-edit-manually'),
  bridgeSet('3-bridge-song', 2, { ...set(4, 5), added: '4-bridge-song' }, '3b-edit-manually')]);
tap('s1-bridge-song', [...c('s1-5-mix-screen'),
  bridgeSet('s1-bridge-song', 1, { ...set('s1', 3), selected: 's1-bridge-song-selected-v2', added: 's1-bridge-song-selected' }, 's1-5-mix-screen'),
  bridgeSet('s1-bridge-song', 2, { ...set('s2', 5), added: 's2-bridge-song' }, 's1-5-mix-screen')]);

