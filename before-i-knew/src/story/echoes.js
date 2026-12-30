// What Sami did, come back to him: people who turn up later in the day
// because of something small he did (or didn't), and one encounter in each
// evening that he can walk past. Nothing here changes which ending he
// reaches. The lines aren't in the scripts: Damascus dialect, marked
// `draft` (the dialogue log tags them) until they've been read over.

import { POSES } from '../rigs/person.js';
import { jerryCan } from '../sets/town.js';
import { echo } from './notebook.js';

export const PEOPLE = {
  sami: ['سامي', 'Sami'],
  ahmad: ['أحمد', 'Ahmad'],
  daughter: ['بنت الختيار', 'The old man’s daughter'],
  layla: ['ليلى', 'Layla'],
  gardener: ['صاحبة الجنينة', 'The gardener'],
  groom: ['أبو العريس', 'The groom’s father'],
  chalk: ['رجل الطباشير', 'The man with the chalk'],
  karim: ['أم كريم', 'Um Karim'],
  jasmine: ['بيّاع الياسمين', 'The jasmine seller'],
  maher: ['الضابط ماهر', 'Officer Maher'],
};

// [who (a key above, or null for what Sami makes of it), Arabic, English, seconds, style]
export const LINES = {
  // the old man's daughter, at her door at night (you carried his water)
  daughter_1: ['daughter', 'إنت سامي؟ أبوي ما بطّل يحكي عنك.', 'Are you Sami? My father hasn’t stopped talking about you.', 4],
  daughter_2: ['sami', 'وصلت المي؟', 'Did the water get here?', 2.4],
  daughter_3: ['daughter', 'شربوا الولاد وناموا. أول مرة من تلات أيام بيناموا بلا ما يبكوا.', 'The children drank, and slept. First time in three days they’ve gone to sleep without crying.', 6],
  // (you walked on)
  jugs_1: [null, 'غالونين فاضيين قدّام باب. عرفتهن.', 'Two empty jugs outside a door. I knew them.', 4.4, 'examine'],
  // Layla, in the evening (you ran for them)
  layla_1: ['layla', 'عمو سامي! أخي بطّل يخاف. قلتلّو إنك كنت معنا.', 'Uncle Sami! My brother’s not scared any more. I told him you were with us.', 5],
  layla_2: ['sami', 'فوتي لجوّا يا ليلى. قبل العتمة.', 'Go inside, Layla. Before dark.', 3.4],
  // (you took cover)
  layla_3: [null, 'ليلى. شافتني، وما قالت شي.', 'Layla. She saw me, and said nothing.', 4, 'examine'],
  // the gardener, at dawn (you watered)
  gardener_1: ['gardener', 'في حدا سقى الجنينة بالليل. ورجّع السطل محلّو.', 'Someone watered the garden in the night. And put the can back.', 4.6],
  gardener_2: ['sami', 'يمكن الجيران.', 'The neighbours, maybe.', 2.6],
  gardener_3: ['gardener', 'يمكن. الله يسقي قلبو مين ما كان. خود، نعنع.', 'Maybe. God water their heart, whoever it was. Here. Mint.', 4.8],
  // the groom's father, at dawn (you opened the door)
  groom_1: ['groom', 'تفضّل، حلوان العرس. إبني تجوّز مبارح، تحت الأرض.', 'Here, for the wedding. My son got married last night, under the ground.', 5],
  groom_2: ['groom', 'شفتك عالباب. ليش ما فتت؟', 'I saw you at the door. Why didn’t you come in?', 3.6],
  groom_3: ['sami', 'مبروك يا عم.', 'Congratulations, uncle.', 2.6],
  groom_4: ['groom', 'المرة الجاية بتفوت.', 'Next time, you come in.', 3],
  // the cat (you stroked it that afternoon)
  cat_1: [null, 'عرفتني من ريحة إيدي.', 'It knew me by my hand.', 3.4, 'whisper'],
  // Maher, at dawn (the tea)
  tea_yes: ['maher', 'شربت من إيدي. هون هالشي بينحسب.', 'You drank from my hand. Out here, that counts.', 4],
  tea_no: ['maher', 'تركت الشاي يبرد. ما نسيت.', 'You let the tea go cold. I noticed.', 3.6],

  // Retrieval: a man who keeps count of the sniper
  chalk_1: ['chalk', 'بدك تقطع؟ استنّى. أنا بحسبلو.', 'You want to cross? Wait. I keep count of him.', 3.8],
  chalk_2: ['sami', 'لمين؟', 'Of who?', 1.8],
  chalk_3: ['chalk', 'للقنّاص. صرلي شهر عم علّم عالحيط. بيشرب، بيدخّن، بيلتفت. متل كل الناس.', 'The sniper. A month I’ve been marking this wall. He drinks, he smokes, he looks away. Like anyone.', 7],
  chalk_4: ['sami', 'وليش عم تحسب؟', 'Why keep count?', 2.4],
  chalk_5: ['chalk', 'ولادي بيقطعوا من هون عالمي.', 'My children cross here for water.', 3.4],
  chalk_6: ['chalk', 'هلّق بياخد وقتو. بس يغيب، عدّ لخمسة، وامشي.', 'He takes his time about now. When he’s gone, count to five, and walk.', 5],

  // The Witness: a letter to be read out
  letter_1: ['karim', 'يا ابني، بتعرف تقرا؟ نضّاراتي انكسروا من شهر.', 'Son, can you read? My glasses broke a month ago.', 4.4],
  letter_2: ['sami', 'إي خالتي. هاتي.', 'Yes, auntie. Give it here.', 2.4],
  letter_3: ['karim', 'من كريم. وصلت مع واحد من النفق. صرلي أسبوع حاملتها.', 'From Karim. It came with a man through the tunnel. I’ve been carrying it a week.', 5.4],
  letter_4: ['sami', '"يمّا، أنا بخير. عم اشتغل بفرن. كل ما تطلع ريحة الخبز بتذكّرك."', '“Mum, I’m well. I’m working in a bakery. Every time the bread comes out, I think of you.”', 7],
  letter_5: ['sami', '"لا تبعتيلي مصاري. ولا تقولي لأبي إني عم دخّن."', '“Don’t send me money. And don’t tell Dad I’m smoking.”', 5],
  letter_6: ['karim', 'أبوه مات من سنتين. ما قدرت قلّو.', 'His father died two years ago. I couldn’t tell him.', 4.6],
  letter_7: ['karim', 'الله يخليلك أمك.', 'God keep your mother for you.', 3],
  letter_8: ['karim', 'حافظتها هلّق. شكراً يا ابني.', 'I know it by heart now. Thank you, son.', 3.6],
  answer_1: ['karim', 'اكتبلو إني بخير. وإني عم آكل منيح.', 'Write that I’m well. And that I’m eating well.', 4.2],
  answer_2: ['sami', 'وعن أبوه؟', 'And about his father?', 2.4],
  answer_3: ['karim', 'قلّو... قلّو أبوه بيسلّم عليه.', 'Tell him... tell him his father sends his love.', 5],

  // Grief, in 2009: jasmine for his mother
  jasmine_1: ['ahmad', 'استنّى. بدي آخد طوق ياسمين لأمي.', 'Wait. I want to get a jasmine garland for my mother.', 4],
  jasmine_2: ['sami', 'كل خميس؟', 'Every Thursday?', 2],
  jasmine_3: ['ahmad', 'كل خميس. بتقول ريحتو بتضل بالبيت للخميس التاني.', 'Every Thursday. She says the smell stays in the house until the next one.', 5.2],
  jasmine_4: ['jasmine', 'سلّملي عليها. قلّها من جنينتي.', 'Give her my best. Tell her it’s from my own garden.', 4],
  // and in her flat, five years on
  jasmine_5: [null, 'طوق ياسمين ناشف، معلّق جنب الصورة.', 'A dried jasmine garland, hanging by the photograph.', 5, 'examine'],
};

// A line by key, waited for; and its mark in the log.
export function* sayEcho(g, key) {
  const [who, ar, en, secs, style = ''] = LINES[key];
  const step = g.say(who ? PEOPLE[who] : null, [ar, en], secs, style);
  const first = step.next();
  const last = g.text.log[g.text.log.length - 1];
  if (last && last.line[1] === en) last.draft = true;
  if (!first.done) yield first.value;
  yield* step;
}
function* talk(g, keys) {
  yield () => !g.speaking;
  for (const k of keys) {
    yield* sayEcho(g, k);
    yield 0.35;
  }
}

// What each thing done is called in "Your story", once it has come back.
export const CAME_BACK = {
  water: ['حملتَ ماء رجل عجوز. نام أحفاده.', 'You carried an old man’s water. His grandchildren slept.'],
  jugs: ['مررتَ برجل يحمل الماء. عرفتَ الغالونين عند الباب.', 'You walked past a man with his water. You knew the jugs at the door.'],
  layla: ['ركضتَ إلى الأطفال. لم يعد أخو ليلى خائفاً.', 'You ran to the children. Layla’s brother isn’t scared any more.'],
  silence: ['احتميتَ. رأتك ليلى، ولم تقل شيئاً.', 'You took cover. Layla saw you, and said nothing.'],
  garden: ['سقيتَ حديقة غيرك. بقي لك نعنع.', 'You watered someone’s garden. There was mint.'],
  wedding: ['فتحتَ باب عرس. دُعيتَ إلى القادم.', 'You opened the door on a wedding. You’re asked to the next.'],
  cat: ['داعبتَ قطة. عرفتك في الليل.', 'You stroked a cat. It knew you in the dark.'],
  tea: ['شربتَ شاي ماهر. حُسب لك.', 'You drank Maher’s tea. It counted.'],
  cold: ['تركتَ شاي ماهر يبرد. لاحظ ذلك.', 'You let Maher’s tea go cold. He noticed.'],
  chalk: ['توقفتَ عند رجل يعدّ. كسبتَ ثواني.', 'You stopped for a man who counts. It bought you seconds.'],
  letter: ['قرأتَ رسالة كريم على أمه.', 'You read Karim’s letter to his mother.'],
  jasmine: ['انتظرتَ أحمد عند بيّاع الياسمين. ما زال الطوق معلّقاً.', 'You waited while Ahmad bought jasmine. It’s still hanging there.'],
};

// Someone who has something to say to him, said as he passes: he needn't
// stop, and if he walks on they let him go.
function passing(g, { outfit, x, f = -1, scale = 1, o = null, pose = null, arms = null, prop = null, lines, id, near = 150, gift = null }) {
  const w = g.npc(outfit, x, { f, scale });
  if (o) w.rig.o = { ...w.rig.o, ...o };
  if (pose) w.override = pose;
  if (arms) w.arms = arms;
  if (prop) w.rig.prop = prop;
  w.update(0.016, {});
  const here = () => g.npcs.includes(w) && w.visible !== false;
  g.runner.run(
    (function* () {
      yield () => !here() || (Math.abs(g.player.x - w.x) < near && !g.locked && !g.speaking && !g.roaming && g.level === w.level);
      if (!here()) return;
      w.f = g.player.x > w.x ? 1 : -1;
      echo(id);
      for (const k of lines) {
        if (!here() || Math.abs(g.player.x - w.x) > 620 || g.locked) return;
        if (Math.abs(g.player.x - w.x) > 24) w.f = g.player.x > w.x ? 1 : -1;
        yield* sayEcho(g, k);
        yield 0.3;
        if (gift && gift[0] === k) gift[1](w);
      }
    })(),
  );
  w.level = g.level;
  return w;
}

// Mint, or a sweet wrapped in paper, held out.
const sprig = (c, h) => {
  c.strokeStyle = '#5f7f3e';
  c.lineWidth = 1.6;
  for (const [dx, dy] of [[4, -13], [0, -15], [7, -9]]) {
    c.beginPath();
    c.moveTo(h[0] + 2, h[1]);
    c.quadraticCurveTo(h[0] + 2, h[1] - 7, h[0] + 2 + dx, h[1] + dy);
    c.stroke();
  }
  c.fillStyle = '#7ea04e';
  for (const [dx, dy] of [[6, -13], [2, -15], [9, -9], [1, -8], [5, -6]]) {
    c.beginPath();
    c.ellipse(h[0] + dx, h[1] + dy, 3.4, 1.9, dx, 0, 7);
    c.fill();
  }
};
const tray = (c, h) => {
  c.fillStyle = '#b9b2a2';
  c.fillRect(h[0] - 6, h[1] - 3, 34, 3);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = ['#d98a9a', '#e8d9a8', '#9fc0b0'][i % 3];
    c.fillRect(h[0] - 3 + i * 6, h[1] - 8, 4.6, 5);
  }
};

// ------------------------------------------------------------- by act --

export function addEchoes(g, act, { x = null } = {}) {
  const s = g.state;
  const helpedChildren = s.children_helped === true;
  if (act === 'act2') {
    // Layla, in the evening, wherever he goes
    passing(g, {
      outfit: 'layla', x, scale: 0.64, f: -1, near: 130,
      pose: helpedChildren ? { ...POSES.stand } : { ...POSES.kerb, head: 0.2 },
      lines: helpedChildren ? ['layla_1', 'layla_2'] : ['layla_3'],
      id: helpedChildren ? 'layla' : 'silence',
    });
  } else if (act === 'act3w') {
    if (s.helped_old_man) passing(g, { outfit: 'woman', x: 960, f: -1, o: { headColor: '#4a5a6a' }, lines: ['daughter_1', 'daughter_2', 'daughter_3'], id: 'water' });
    else if (s.helped_old_man === false) {
      g.a.jugs = 960;
      g.level.add({ id: 'jugs', x: 960, y: -40, range: 90, look: true, box: [84, 54], by: 12, label: ['تفحّص', 'Examine'], use: () => {
        g.runner.run(sayEcho(g, 'jugs_1'));
        echo('jugs');
      } });
    }
  } else if (act === 'act4') {
    if (s.wedding_seen) passing(g, { outfit: 'man3', x: 360, f: -1, o: { layer: { kind: 'jacket', color: '#2c2a30' } }, arms: { armN: 1.05, foreN: 1.45 }, prop: tray, lines: s.blessed_wedding ? ['groom_1', 'groom_3', 'groom_4'] : ['groom_1', 'groom_2', 'groom_3', 'groom_4'], id: 'wedding' });
    if (s.watered_garden) {
      passing(g, { outfit: 'woman', x: 640, f: -1, o: { headColor: '#6f7f5a' }, lines: ['gardener_1', 'gardener_2', 'gardener_3'], id: 'garden', gift: ['gardener_2', (w) => {
        w.arms = { armN: 1.15, foreN: 1.35 };
        w.rig.prop = sprig;
      }] });
    }
  }
}

export function drawEchoes(R, g) {
  const a = g.a;
  if (a.jugs) {
    R.cast((c) => {
      jerryCan(c, a.jugs - 18, 0);
      jerryCan(c, a.jugs + 18, 0, 1, '#d4a82a');
    });
  }
  if (a.chalkX) {
    // a sheet of ply against the wall, and a month of him on it, in fives
    const x0 = a.chalkX + 22;
    R.cast((c) => {
      c.save();
      c.transform(1, 0, -0.05, 1, 0, 0);
      c.fillStyle = '#3f352b';
      c.fillRect(x0 - 2, -186, 116, 186);
      const wood = c.createLinearGradient(x0, 0, x0 + 112, 0);
      wood.addColorStop(0, '#6d5a46');
      wood.addColorStop(0.5, '#7a6650');
      wood.addColorStop(1, '#64523f');
      c.fillStyle = wood;
      c.fillRect(x0, -184, 112, 182);
      c.strokeStyle = 'rgba(40,28,18,0.28)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 7; i++) {
        c.moveTo(x0 + 8 + i * 15, -184);
        c.bezierCurveTo(x0 + 2 + i * 16, -130, x0 + 16 + i * 14, -60, x0 + 9 + i * 15, -2);
      }
      c.stroke();
      c.strokeStyle = 'rgba(240,236,224,0.82)';
      c.lineWidth = 1.7;
      c.lineCap = 'round';
      c.beginPath();
      for (let row = 0; row < 5; row++) {
        for (let k = 0; k < 4; k++) {
          const x = x0 + 9 + k * 26;
          const y = -174 + row * 22;
          if (row === 4 && k > 1) break;
          for (let i = 0; i < 4; i++) {
            c.moveTo(x + i * 4.6, y + (i % 2));
            c.lineTo(x + i * 4.6 - 0.6, y + 14);
          }
          c.moveTo(x - 3, y + 11);
          c.lineTo(x + 17, y + 3);
        }
      }
      c.stroke();
      c.restore();
    });
  }
}

// ------------------------------------------------------ the encounters --

// Retrieval: the man with the chalk, before the second lane.
export function addChalkMan(g, x) {
  const w = g.npc('man2', x, { f: 1 });
  w.rig.o = { ...w.rig.o, beard: 'stubble', top: '#6f6a5c' };
  const mark = (t) => ({ ...POSES.stand, head: -0.05, armN: 2.0 + Math.sin(t * 1.4) * 0.12, foreN: 2.25 + Math.sin(t * 2.3) * 0.08 });
  w.override = mark;
  g.a.chalkX = x;
  g.level.add({
    id: 'chalkman', x: x - 10, y: -120, range: 95, label: ['اسأله عن العلامات', 'Ask about the marks'], box: [90, 180], by: 26,
    enabled: () => !g.a.counted && !g.locked && !g.roaming,
    use: () => g.runner.run((function* () {
      g.a.counted = true;
      echo('chalk');
      w.override = null;
      g.roam(x - 135, x - 62, { who: w }); // (short of the first lane)
      g.offer({ label: ['مرّر يدك على العلامات', 'Run a hand over the marks'], secs: 2.2, times: Infinity, pose: (k, t) => ({ armN: 1.85 + Math.sin(t * 2) * 0.2, foreN: 2.0, head: -0.05 }), on: () => g.sound.noise({ dur: 0.8, freq: 2200, q: 0.7, vol: 0.02 }) });
      yield* talk(g, ['chalk_1', 'chalk_2', 'chalk_3', 'chalk_4', 'chalk_5', 'chalk_6']);
      w.f = 1;
      w.override = mark;
      g.lock(false);
    })()),
  });
}

// The Witness: Um Karim, and the letter she can't read.
export function addLetter(g, x, when) {
  const w = g.npc('woman2', x, { f: -1 });
  w.rig.o = { ...w.rig.o, headColor: '#7a6a72', top: '#4f4550' };
  w.arms = { armN: 0.7, foreN: 1.9 };
  const sheet = (c, h) => {
    c.save();
    c.translate(h[0] + 4, h[1] - 4);
    c.rotate(-0.2);
    c.fillStyle = '#ece4d0';
    c.fillRect(-2, -13, 14, 19);
    c.fillStyle = 'rgba(50,60,110,0.6)';
    for (let i = 0; i < 5; i++) c.fillRect(0, -10 + i * 3.2, 9 - (i % 2) * 2, 0.9);
    c.restore();
  };
  w.rig.prop = sheet;
  g.level.add({
    id: 'letter', x: x - 10, y: -110, range: 95, label: ['تحدّث إلى المرأة', 'Talk to the woman'], box: [80, 176], by: 24,
    enabled: () => when() && !g.a.letter && !g.locked && !g.roaming,
    use: () => g.runner.run((function* () {
      const p = g.player;
      g.a.letter = true;
      g.state.read_letter = true;
      echo('letter');
      g.roam(x - 240, x - 60, { who: w });
      yield* talk(g, ['letter_1', 'letter_2']);
      g.lock();
      yield* g.standBy(w, { gap: 66, side: -1 });
      w.rig.prop = null;
      w.arms = null;
      p.override = { ...POSES.stand, armN: 0.95, foreN: 2.05, armF: 0.85, foreF: 1.95, head: 0.35 };
      p.rig.prop = sheet;
      g.sound.paper();
      yield* talk(g, ['letter_3']);
      g.offer({ label: ['ارفعها إلى الضوء', 'Tilt it to the light'], hold: true, times: Infinity, pose: { armN: 1.45, foreN: 2.15, armF: 1.35, foreF: 2.05, head: 0.02 } });
      yield* talk(g, ['letter_4', 'letter_5']);
      w.override = { ...POSES.stand, head: 0.35 };
      yield 1;
      yield* talk(g, ['letter_6']);
      const i = yield* g.choose(null, [
        { ar: 'اقرأها مرة ثانية', en: 'Read it to her again' },
        { ar: 'اكتب لها الجواب', en: 'Write her answer down' },
      ], { aside: true });
      w.override = null;
      if (i === 0) {
        g.offer({ label: ['مرّر إصبعك على السطر', 'Follow the line with your finger'], secs: 2, times: Infinity, pose: (k, t) => ({ armN: 1.05 + Math.sin(t * 2) * 0.08, foreN: 1.95, head: 0.42 }) });
        yield* talk(g, ['letter_4', 'letter_8']);
      } else {
        g.state.wrote_answer = true;
        g.offer({ label: ['اكتب', 'Write'], secs: 1.7, times: Infinity, pose: (k, t) => ({ armN: 0.95 + Math.sin(t * 10) * 0.06, foreN: 1.8 + Math.sin(t * 15) * 0.06, head: 0.42 }), on: () => g.sound.noise({ dur: 0.9, freq: 3100, q: 0.9, vol: 0.03 }) });
        yield* talk(g, ['answer_1', 'answer_2', 'answer_3']);
      }
      p.rig.prop = null;
      p.override = null;
      w.arms = { armN: 0.7, foreN: 2.3 };
      w.rig.prop = sheet;
      g.sound.paper();
      yield* talk(g, ['letter_7']);
      g.lock(false);
    })()),
  });
}

// Grief, 2009: Ahmad stops for jasmine, if Sami will wait.
export function addJasmine(g, x) {
  g.level.add({
    id: 'jasmine', x, y: -120, range: 110, label: ['توقّف عند الياسمين', 'Stop for the jasmine'], box: [130, 130], by: 20,
    enabled: () => g.a.mem === 'campus' && !g.state.jasmine && !g.locked && !g.roaming && !!g.a.follow,
    use: () => g.runner.run((function* () {
      const w = g.a.follow;
      g.state.jasmine = true;
      echo('jasmine');
      g.roam(x - 220, x - 76, {});
      w.goal = x - 22; // at the rack, the seller the other side of it
      w.goalOpts = { speedScale: 0.5 };
      yield* talk(g, ['jasmine_1', 'jasmine_2']);
      w.f = 1;
      w.arms = { armN: 1.2, foreN: 1.4 };
      yield* talk(g, ['jasmine_3']);
      w.arms = { armN: 0.9, foreN: 2.4, head: 0.2 }; // to his face, to smell it
      w.rig.prop = (c, h) => garland(c, h[0] + 2, h[1] + 2, 1, false);
      yield* talk(g, ['jasmine_4']);
      w.arms = null;
      g.lock(false);
    })()),
  });
}

// A garland of jasmine: fresh, or five years dry.
export function garland(c, x, y, s = 1, dry = false) {
  c.strokeStyle = dry ? '#6a5236' : '#6f8a4a';
  c.lineWidth = 1.2 * s;
  c.beginPath();
  c.ellipse(x, y + 13 * s, 8 * s, 14 * s, 0, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    c.fillStyle = dry ? (i % 3 ? '#a08358' : '#7e6440') : i % 3 ? '#fbf7ea' : '#e9e2c6';
    c.beginPath();
    c.arc(x + Math.cos(a) * 8 * s, y + 13 * s + Math.sin(a) * 14 * s, (dry ? 1.7 : 2.3) * s, 0, Math.PI * 2);
    c.fill();
  }
}
