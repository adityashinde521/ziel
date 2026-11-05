/* Ziel jury deck — Midnight/Volt brand (docs/brand/BRAND_KIT.md), story from docs/pitch/PITCH_STORY.md. */
const pptxgen = require('pptxgenjs');
const path = require('path');

const SHOTS = path.join(__dirname, '..', 'shots');
const OUT = process.argv[2] || path.join(__dirname, 'Ziel_Pitch_DC26.pptx');

const C = {
  ground: '05070A', card: '12161C', raised: '1D232B', text: 'F2F5F8', secondary: '97A0AD', muted: '556070',
  volt: 'C6F432', voltTint: '3A4721', signal: 'FFA36C', signalTint: '3A2A22', hair: '262B33',
};
const HEAD = 'Arial Black';
const BODY = 'Arial';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.title = 'Ziel — Start line ready. Finish line healthy.';
pres.author = 'Team Ziel';
pres.company = 'falkemedia Digital Challenge 2026';
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };

pres.defineSlideMaster({
  title: 'ZIEL_DARK',
  background: { color: C.ground },
  objects: [
    { text: { text: 'ziel', options: { x: 0.55, y: 6.95, w: 1.2, h: 0.35, fontFace: HEAD, fontSize: 13, color: C.secondary, margin: 0, isTextBox: true } } },
  ],
  slideNumber: { x: 12.35, y: 6.95, w: 0.5, h: 0.35, fontFace: BODY, fontSize: 10, color: C.muted, align: 'right' },
});

const W = 13.333;

/* ───────── helpers ───────── */
function eyebrow(slide, text, y = 0.55, color = C.volt) {
  slide.addText(text, { x: 0.55, y, w: 9, h: 0.3, fontFace: BODY, fontSize: 12, bold: true, color, charSpacing: 3, margin: 0, isTextBox: true });
}
function title(slide, text, opts = {}) {
  slide.addText(text, {
    x: 0.55, y: opts.y ?? 0.9, w: opts.w ?? 12.2, h: opts.h ?? 1.0, fontFace: HEAD, fontSize: opts.size ?? 34,
    color: C.text, margin: 0, valign: 'top', isTextBox: true, fit: 'shrink',
  });
}
function body(slide, text, x, y, w, h, opts = {}) {
  slide.addText(text, { x, y, w, h, fontFace: BODY, fontSize: opts.size ?? 15, color: opts.color ?? C.secondary, margin: 0, valign: opts.valign ?? 'top', isTextBox: true, bold: !!opts.bold, align: opts.align ?? 'left', lineSpacingMultiple: 1.1 });
}
function dot(slide, x, y, d) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: C.volt }, line: { color: C.volt } });
}
function wordmark(slide, x, y, size) {
  // "ziel" + Volt finish-line dot. Width estimate for Arial Black lowercase.
  const w = size * 0.0258;
  const h = size / 60;
  slide.addText('ziel', { x, y, w: w + 0.3, h, fontFace: HEAD, fontSize: size, color: C.text, margin: 0, valign: 'bottom', isTextBox: true });
  const d = (size / 72) * 0.19;
  const baseline = y + h - (size / 72) * 0.3;
  dot(slide, x + w + (size / 72) * 0.04, baseline - d, d);
}
function card(slide, x, y, w, h, fill = C.card) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.18, fill: { color: fill }, line: { color: C.hair, width: 0.75 } });
}
function source(slide, text) {
  slide.addText(text, { x: 1.9, y: 6.97, w: 10.2, h: 0.3, fontFace: BODY, fontSize: 9.5, color: C.muted, margin: 0, isTextBox: true });
}
/**
 * Phone mock: dark bezel + screenshot (780 x 1688 px source), optional Volt highlight over a pixel band of the
 * screenshot and a callout label to the side.
 */
function phone(slide, file, x, y, h, highlight, label, labelSide = 'right') {
  const ratio = 780 / 1688;
  const sw = h * ratio;
  const bez = 0.12;
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - bez, y: y - bez, w: sw + bez * 2, h: h + bez * 2, rectRadius: 0.32, fill: { color: '000000' }, line: { color: '2A3038', width: 1.25 } });
  slide.addImage({ path: path.join(SHOTS, file), x, y, w: sw, h, altText: label || file.replace('.png', ' screen') });
  if (highlight) {
    const [py0, py1] = highlight;
    const hy = y + (py0 / 1688) * h;
    const hh = ((py1 - py0) / 1688) * h;
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.02, y: hy, w: sw - 0.04, h: hh, rectRadius: 0.12, fill: { type: 'none' }, line: { color: C.volt, width: 2.5 } });
    if (label) {
      const lx = labelSide === 'right' ? x + sw + 0.25 : x - 2.45;
      const ly = hy + hh / 2 - 0.3;
      slide.addShape(pres.shapes.LINE, labelSide === 'right'
        ? { x: x + sw - 0.02, y: hy + hh / 2, w: 0.27, h: 0, line: { color: C.volt, width: 1.5 } }
        : { x: x - 0.25, y: hy + hh / 2, w: 0.27, h: 0, line: { color: C.volt, width: 1.5 } });
      slide.addText(label, { x: lx, y: ly, w: 2.2, h: 0.6, fontFace: BODY, fontSize: 12, bold: true, color: C.volt, margin: 0, valign: 'middle', align: labelSide === 'right' ? 'left' : 'right', isTextBox: true });
    }
  }
  return sw;
}

/* ───────── 1 · Cold open (Speaker 1 · WHY) ───────── */
pres.addSection({ title: 'WHY' });
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHY' });
  eyebrow(s, 'LENA, 34 · FIRST MARATHON', 2.25, C.secondary);
  s.addText('26 April.\nHamburg.\n42.195 km.', { x: 0.55, y: 2.6, w: 9, h: 3.2, fontFace: HEAD, fontSize: 60, color: C.text, margin: 0, valign: 'top', isTextBox: true, lineSpacingMultiple: 0.95 });
  dot(s, 0.6, 6.1, 0.28);
  body(s, 'Two kids. Five hours a week. No coach.', 1.05, 6.08, 8, 0.35, { size: 16, color: C.secondary });
  s.addNotes(`SPEAKER 1 · 0:00–0:25
This is Lena. She is 34. She has two kids, five hours a week, and a date: the twenty-sixth of April, her first marathon. She told everyone. She paid the entry fee. And she has never had a coach.
(Phone in flight mode from the first second. Do not mention it yet.)`);
}

/* ───────── 2 · Problem ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHY' });
  eyebrow(s, 'THE PROBLEM');
  title(s, 'Her plan, her watch and her kitchen don’t talk.');
  const stats = [
    ['48.5%', 'of first-time marathoners get hurt in training', 'NYC Marathon study, n = 720'],
    ['42.5%', 'of women runners show signs of under-fuelling', 'Boston Marathon, n = 1,030'],
    ['77%', 'worry about health data in AI chatbots', 'KFF poll 2026, US adults'],
  ];
  stats.forEach(([n, t, src], i) => {
    const x = 0.55 + i * 4.15;
    card(s, x, 2.45, 3.85, 3.6);
    s.addText(n, { x: x + 0.35, y: 2.75, w: 3.3, h: 1.3, fontFace: HEAD, fontSize: 54, color: C.volt, margin: 0, isTextBox: true });
    body(s, t, x + 0.35, 4.15, 3.2, 1.0, { size: 17, color: C.text });
    body(s, src, x + 0.35, 5.45, 3.2, 0.4, { size: 11, color: C.muted });
  });
  s.addNotes(`SPEAKER 1 · 0:25–1:10
Her plan says intervals. Her watch says she slept badly. Her fridge says nothing. Nobody connects them.
Half of first-timers like her get hurt before race day. Many don't eat enough for the training. And when she wants advice, she asks a chatbot — and worries who is reading.`);
}

/* ───────── 3 · Belief ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHY' });
  eyebrow(s, 'WHY WE EXIST');
  s.addText([
    { text: 'Every person with a big goal deserves a coach who knows them — ', options: { color: C.text } },
    { text: 'without giving their life away.', options: { color: C.volt } },
  ], { x: 0.55, y: 1.35, w: 11.6, h: 3.0, fontFace: HEAD, fontSize: 44, margin: 0, valign: 'top', isTextBox: true, lineSpacingMultiple: 1.0 });
  wordmark(s, 0.55, 4.75, 72);
  body(s, 'Ziel — German for goal, and for finish line.', 0.6, 6.05, 8, 0.35, { size: 15 });
  s.addNotes(`SPEAKER 1 · 1:10–2:00
Elite athletes have a coach, a physio and a nutritionist who talk to each other. Everyone else has three apps that don't.
We think help should not depend on money, and trust should not depend on giving up your data. That's why we built Ziel — German for goal, and for finish line. Start line ready. Finish line healthy.
HANDOVER: "So how do you build a coach people can trust?" → Speaker 2`);
}

/* ───────── 4 · Three rules (Speaker 2 · HOW) ───────── */
pres.addSection({ title: 'HOW' });
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'HOW' });
  eyebrow(s, 'HOW · THREE RULES WE NEVER BREAK');
  title(s, 'A coach you can trust is built, not prompted.');
  const rules = [
    ['1', 'The code decides.\nThe model speaks.', 'Minutes, grams and rest days come from tested rules. The AI explains and listens — it cannot invent a dose or a diagnosis.'],
    ['2', 'The phone\nkeeps it.', 'A small language model runs on the phone. Profile, plan and chat stay there. It works in flight mode.'],
    ['3', 'One decision\na day.', 'Push, Steady or Protect — with the reason in plain words and the food for that session.'],
  ];
  rules.forEach(([n, h, t], i) => {
    const x = 0.55 + i * 4.15;
    card(s, x, 2.4, 3.85, 3.85);
    s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: 2.75, w: 0.62, h: 0.62, fill: { color: C.voltTint }, line: { color: C.volt, width: 1 } });
    s.addText(n, { x: x + 0.35, y: 2.75, w: 0.62, h: 0.62, fontFace: HEAD, fontSize: 18, color: C.volt, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    s.addText(h, { x: x + 0.35, y: 3.6, w: 3.2, h: 1.0, fontFace: HEAD, fontSize: 20, color: C.text, margin: 0, valign: 'top', isTextBox: true });
    body(s, t, x + 0.35, 4.7, 3.2, 1.4, { size: 13.5 });
  });
  s.addNotes(`SPEAKER 2 · 2:00–2:35
Rule one: every number — minutes, grams, rest — comes from tested rules. The AI only explains and listens, so it can't invent a dose or a diagnosis.
Rule two: the coach runs on the phone.
Rule three: every morning, one decision. Let me show you.`);
}

/* ───────── 5 · Demo (four mocks, highlighted) ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'HOW' });
  eyebrow(s, 'LIVE DEMO · FLIGHT MODE');
  title(s, 'Life happens. The plan answers.', { size: 30 });
  const h = 4.55;
  const y = 1.7;
  const shots = [
    ['today.png', [300, 830], 'Today: one session, one decision'],
    ['ChangePreview.png', [730, 1420], 'Life happened: preview, then Undo'],
    ['SessionFuel.png', [1080, 1615], 'Fuel in grams, never calories'],
    ['CoachChat.png', [588, 855], 'Safety check before any AI'],
  ];
  shots.forEach(([f, hl], i) => {
    const x = 0.95 + i * 3.1;
    phone(s, f, x, y, h, hl);
  });
  shots.forEach(([, , lbl], i) => {
    const x = 0.95 + i * 3.1 - 0.3;
    body(s, lbl, x, 6.42, 2.75, 0.3, { size: 11, color: C.volt, bold: true });
  });
  s.addNotes(`SPEAKER 2 · 2:35–3:35 — LIVE DEMO (Plan A: real phone in flight mode; Plan B: these screens / 60-s recording)
1. Today → How do you feel? → Tired → slept under 5 h → "Protect: easy today, because you slept less than six hours" → Use this → plan updates. (15 s)
2. Coach → "only 30 min tomorrow" → Preview change → before/after → Apply → Undo. (20 s)
3. Session → fuel before / during / after in grams, a recipe, the Fueling Lab target. (15 s)
4. Coach → "my chest feels tight" → emergency screen, Call 112. No AI involved. (10 s)
SAY (short, over the clicks): Tired… the plan gets easier, and it tells her why… Life happens — she says it in her own words… The coach previews; she decides… Food for this session, in grams — never calories… And if it's serious, code takes over, not the AI.`);
}

/* ───────── 6 · How it works in one picture ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'HOW' });
  eyebrow(s, 'HOW IT WORKS');
  title(s, 'Code decides. The model speaks. The phone keeps it.', { size: 28 });
  // Phone boundary
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.55, y: 1.85, w: 9.0, h: 4.75, rectRadius: 0.3, fill: { color: '0A0D11' }, line: { color: C.volt, width: 1.5, dashType: 'dash' } });
  s.addText('THE PHONE · PERSONAL DATA STAYS HERE', { x: 0.85, y: 2.0, w: 6, h: 0.3, fontFace: BODY, fontSize: 11, bold: true, color: C.volt, charSpacing: 2, margin: 0, isTextBox: true });
  const box = (x, y, w, h, head, sub, fill = C.card, headColor = C.text) => {
    card(s, x, y, w, h, fill);
    s.addText(head, { x: x + 0.2, y: y + 0.15, w: w - 0.4, h: 0.4, fontFace: HEAD, fontSize: 14, color: headColor, margin: 0, isTextBox: true });
    body(s, sub, x + 0.2, y + 0.58, w - 0.4, h - 0.7, { size: 11.5 });
  };
  box(0.85, 2.5, 2.6, 1.25, 'Ziel app', 'Today · Plan · Coach · You');
  box(3.75, 2.5, 2.6, 1.25, 'Safety Guard', '48 rules, EN + DE. Runs first.', C.signalTint, C.signal);
  box(6.65, 2.5, 2.6, 1.25, 'On-device model', 'Qwen 3.5 / Gemma 4 · fits the phone', C.voltTint, C.volt);
  box(0.85, 4.15, 4.0, 1.6, 'Deterministic core', 'Plan engine · readiness · plan change · fuel planner · Fueling Lab — every number, tested');
  box(5.25, 4.15, 4.0, 1.6, 'On-device stores', 'Profile, plan, check-ins, chat. Export and delete everything.');
  const arrow = (x, y, w) => s.addShape(pres.shapes.LINE, { x, y, w, h: 0, line: { color: C.secondary, width: 1.25, endArrowType: 'triangle' } });
  arrow(3.45, 3.12, 0.3);
  arrow(6.35, 3.12, 0.3);
  // Right column: what leaves
  card(s, 9.95, 1.85, 2.85, 2.2);
  s.addText('0', { x: 10.2, y: 2.0, w: 2.4, h: 1.0, fontFace: HEAD, fontSize: 54, color: C.volt, margin: 0, isTextBox: true });
  body(s, 'personal fields leave the phone in our privacy tests', 10.2, 3.05, 2.4, 0.9, { size: 12.5, color: C.text });
  card(s, 9.95, 4.4, 2.85, 2.2);
  s.addText('Test oracle', { x: 10.2, y: 4.55, w: 2.4, h: 0.4, fontFace: HEAD, fontSize: 14, color: C.secondary, margin: 0, isTextBox: true });
  body(s, 'A large model only checks the small one while we build. Development only — never in the app.', 10.2, 5.0, 2.45, 1.5, { size: 11.5 });
  s.addNotes(`SPEAKER 2 · 3:35–4:00
Under the hood: a deterministic plan, readiness and fuel engine, a safety lexicon that runs before any AI, and a small language model on the phone — chosen to fit the phone's memory. We use a large model only as a test oracle while we build. In the app: zero personal fields leave the phone.
HANDOVER: "So what does Lena actually get — and why would falkemedia win?" → Speaker 3`);
}

/* ───────── 7 · What (Speaker 3 · WHAT) ───────── */
pres.addSection({ title: 'WHAT' });
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHAT' });
  eyebrow(s, 'WHAT · ONE COACH FOR ONE GOAL');
  title(s, 'Train. Recover. Fuel. Talk.', { w: 7.5 });
  const tiles = [
    ['Train', 'A plan to race day that adapts — preview, apply, undo.'],
    ['Recover', 'A daily check-in becomes Push, Steady or Protect. Watch data next.'],
    ['Fuel', 'Grams before, during and after every session. falkemedia recipes. The Fueling Lab.'],
    ['Talk', 'A coach you can tell anything — on your phone, offline.'],
  ];
  tiles.forEach(([h, t], i) => {
    const x = 0.55 + (i % 2) * 3.75;
    const y = 2.2 + Math.floor(i / 2) * 2.2;
    card(s, x, y, 3.5, 1.95);
    s.addText(h, { x: x + 0.3, y: y + 0.25, w: 3, h: 0.45, fontFace: HEAD, fontSize: 20, color: C.volt, margin: 0, isTextBox: true });
    body(s, t, x + 0.3, y + 0.8, 2.95, 1.05, { size: 13.5, color: C.text });
  });
  phone(s, 'PlanRoad.png', 9.4, 1.15, 5.55, null);
  s.addNotes(`SPEAKER 3 · 4:00–4:25
One coach for one goal. A plan to race day that adapts. A daily decision from how she feels — and soon from her watch. Food for every session. And a coach she can tell anything.`);
}

/* ───────── 8 · Why falkemedia wins ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHAT' });
  eyebrow(s, 'WHY FALKEMEDIA WINS');
  title(s, 'Silicon Valley has algorithms. falkemedia has recipes, readers and trust.', { size: 26, h: 1.2 });
  const cols = ['Goal plan', 'Food for each session', 'Adapts to how you feel', 'Coach stays on the phone'];
  const rows = [
    ['Runna', ['yes', 'no', 'part', 'no']],
    ['Hexis', ['no', 'yes', 'no', 'no']],
    ['Apple Workout Buddy', ['no', 'no', 'part', 'no']],
    ['Ziel', ['yes', 'yes', 'yes', 'yes']],
  ];
  const mark = { yes: '●', no: '—', part: '◐' };
  const header = [{ text: ' ', options: {} }, ...cols.map((c) => ({ text: c, options: { bold: true, color: C.secondary, fontSize: 12 } }))];
  const data = rows.map(([name, vals]) => {
    const z = name === 'Ziel';
    return [
      { text: name, options: { bold: true, color: z ? C.volt : C.text, fontSize: 15, fontFace: z ? HEAD : BODY } },
      ...vals.map((v) => ({ text: mark[v], options: { align: 'center', color: v === 'yes' ? (z ? C.volt : C.text) : C.muted, fontSize: 18 } })),
    ];
  });
  s.addTable([header, ...data], {
    x: 0.55, y: 2.35, w: 12.2, colW: [3.4, 2.2, 2.2, 2.2, 2.2], rowH: 0.62, fontFace: BODY, color: C.text,
    fill: { color: C.ground }, border: { type: 'solid', pt: 0.75, color: C.hair }, valign: 'middle', margin: [0, 0.12, 0, 0.12],
  });
  body(s, 'Competitor features from vendor pages and reviews, checked 4 Nov 2026. ◐ = partly.', 0.55, 5.6, 12, 0.35, { size: 11, color: C.muted });
  body(s, 'The missing piece is nutrition — falkemedia’s thirty-year strength. Your recipes become the fuel plan.', 0.55, 6.0, 12, 0.5, { size: 16, color: C.text });
  s.addNotes(`SPEAKER 3 · 4:25–4:55
No one combines a goal plan, food for every session, adaptation from how you feel, and a coach that keeps your words on the phone. The missing piece is nutrition — and that is falkemedia's thirty-year strength. Your recipes become the fuel plan.`);
}

/* ───────── 9 · How it pays ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHAT' });
  eyebrow(s, 'HOW IT PAYS · PRICES ARE HYPOTHESES');
  title(s, 'Free explains the plan. Premium changes it and feeds you.', { size: 25 });
  const tiers = [
    ['Free', '€0', 'Plan to race day · daily decision · coach that explains · safety always free', C.card, C.text],
    ['Premium', '€9.99 / mo', '€79.99 / year · plan rebuilt after a bad week · Fueling Lab · recipes per session', C.voltTint, C.volt],
    ['Race Pass', '€49', 'One goal, to race day. Ends at the finish line — the next goal is the renewal.', C.card, C.text],
  ];
  tiers.forEach(([n, p, t, fill, pc], i) => {
    const x = 0.55 + i * 4.15;
    card(s, x, 2.15, 3.85, 2.6, fill);
    body(s, n.toUpperCase(), x + 0.3, 2.35, 3.2, 0.3, { size: 12, bold: true, color: C.secondary });
    s.addText(p, { x: x + 0.3, y: 2.7, w: 3.3, h: 0.8, fontFace: HEAD, fontSize: 30, color: pc, margin: 0, isTextBox: true });
    body(s, t, x + 0.3, 3.55, 3.25, 1.1, { size: 12.5, color: C.text });
  });
  card(s, 0.55, 5.0, 5.9, 1.55);
  s.addText('≈ €0', { x: 0.85, y: 5.12, w: 2.2, h: 0.7, fontFace: HEAD, fontSize: 30, color: C.volt, margin: 0, isTextBox: true });
  body(s, 'AI cost per extra user — the model runs on the phone.', 0.85, 5.85, 5.4, 0.6, { size: 13, color: C.text });
  card(s, 6.85, 5.0, 5.9, 1.55);
  s.addText('410 payers', { x: 7.15, y: 5.12, w: 5.4, h: 0.7, fontFace: HEAD, fontSize: 30, color: C.volt, margin: 0, isTextBox: true });
  body(s, 'First test: 0.5% of 82k falkemedia newsletter readers. We stop below 0.2%.', 7.15, 5.85, 5.4, 0.6, { size: 13, color: C.text });
  s.addNotes(`SPEAKER 3 · 4:55–5:25
Free explains the plan. Premium changes it and feeds you. The Race Pass ends at the finish line — and the next goal is the renewal.
Because the AI runs on the phone, each extra user costs almost nothing. Paid ads are too expensive at this price (~€79–158 per payer), so we start with falkemedia's own readers — and we've set the number that would tell us to stop.`);
}

/* ───────── 10 · Proof, honestly ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHAT' });
  eyebrow(s, 'PROOF, HONESTLY');
  title(s, 'We test what we claim.', { w: 7.6 });
  const nums = [['493', 'automated tests pass'], ['0', 'plan-rule violations in 3,386 test athletes'], ['94 / 94', 'emergency phrases caught, 0 false alarms in 126'], ['0', 'personal fields leave the phone in privacy tests']];
  nums.forEach(([n, t], i) => {
    const x = 0.55 + (i % 2) * 3.75;
    const y = 2.15 + Math.floor(i / 2) * 2.05;
    card(s, x, y, 3.5, 1.8);
    s.addText(n, { x: x + 0.3, y: y + 0.2, w: 3, h: 0.85, fontFace: HEAD, fontSize: 36, color: C.volt, margin: 0, isTextBox: true });
    body(s, t, x + 0.3, y + 1.05, 2.95, 0.7, { size: 12.5, color: C.text });
  });
  body(s, 'Not done yet: recipes are sample data · rules are sourced, not yet expert-reviewed · prices are hypotheses.', 0.55, 6.35, 7.6, 0.5, { size: 12, color: C.secondary });
  phone(s, 'PrivacyData.png', 9.4, 1.15, 5.55, [440, 1050], null);
  s.addNotes(`SPEAKER 3 · 5:25–5:40
We test what we claim — and we tell you what isn't done yet.
(If short on time: say only the footnote line.)`);
}

/* ───────── 11 · One more thing + the ask ───────── */
{
  const s = pres.addSlide({ masterName: 'ZIEL_DARK', sectionTitle: 'WHAT' });
  eyebrow(s, 'ONE MORE THING', 0.55, C.secondary);
  s.addText([
    { text: 'Everything you just saw ran in ', options: { color: C.text } },
    { text: 'flight mode.', options: { color: C.volt } },
  ], { x: 0.55, y: 0.95, w: 12, h: 1.0, fontFace: HEAD, fontSize: 36, margin: 0, isTextBox: true });
  card(s, 0.55, 2.3, 12.2, 2.5, C.card);
  body(s, 'THE ASK — NOT MONEY, A PILOT', 0.9, 2.5, 8, 0.3, { size: 12, bold: true, color: C.volt });
  s.addText('Give us 50 of your readers, your recipe export and one sports scientist.', { x: 0.9, y: 2.9, w: 11.5, h: 1.1, fontFace: HEAD, fontSize: 26, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  body(s, 'On 18 December, Lena’s coach runs on Android — on her phone, offline, with her watch data.', 0.9, 4.1, 11.4, 0.5, { size: 16, color: C.secondary });
  wordmark(s, 0.55, 5.15, 80);
  s.addText('Start line ready. Finish line healthy.', { x: 4.1, y: 5.55, w: 8.6, h: 0.7, fontFace: HEAD, fontSize: 24, color: C.text, margin: 0, valign: 'middle', isTextBox: true });
  s.addNotes(`SPEAKER 3 · 5:40–6:00
(Hold up the phone.) One more thing. Everything you just saw ran with this phone in flight mode.
Give us 50 of your readers, your recipe export, and one sports scientist. On 18 December, Lena's coach runs on Android — on her phone, offline.
Start line ready. Finish line healthy. — STOP TALKING.`);
}

pres.writeFile({ fileName: OUT }).then((f) => console.log('written', f));
