// Act 2: The Evening (العصرية), Path B: the Witness (طريق الشاهد), 4:35 to
// 5:35 pm, from Choice C2, "Who did this?". script/act2.md, 2B-1 to 2B-3.
//
// Grief as method: Sami goes into the southern quarter to find the people
// who saw. Um Said, who went out under the sniper to cover Ahmad, gives him
// Ahmad's bag and the camera in it. A baker hands him bread made of animal
// feed. At a wall of children's drawings he holds the camera, and chooses
// (Choice E): to photograph, so that something survives, or to put it away
// and be with people. Abu Yazan finds him with the lighter and the journal.
//
// Lines come from act2w-lines.js by key; prompts and objectives here are in
// Modern Standard Arabic.

import { addEchoes, addLetter } from './echoes.js';
import { photo as notePhoto } from './notebook.js';
import { addNotes, drawNotes } from './notes.js';
import { POSES } from '../rigs/person.js';
import { writeSave } from '../engine/save.js';
import { lines, tween, fadeTo, actor, clearPeople, moveTo } from './kit.js';
import { populate, tickLife, restoreWorkers } from './life.js';
import { XW, UM_SAID } from './act2bc-map.js';
import { LINES, WHO, CARDS } from './act2w-lines.js';
import { drawQuarter, quarterLook, surfaceAt, drawUmSaidRoom, umSaidLook, UM_SAID_SEAT, BAG_X } from '../sets/witness.js';

const { say, line } = lines(LINES, WHO);
const OBJ = {
  find: ['ابحث عن أم سعيد', 'Find Um Said'],
  walk: ['امشِ في الحارة', 'Walk through the quarter'],
  photos: ['صوّر ما يجب أن يبقى', 'Photograph what should last'],
  people: ['اجلس مع الناس', 'Be with people'],
};
const STREET = [XW.end / 2, XW.end / 2 + 400];
const CAMERA_UP = { ...POSES.stand, armN: 1.85, foreN: 2.95, armF: 1.7, foreF: 2.9, head: 0.05 };
const EATING = { ...POSES.stand, armN: 1.4, foreN: 2.7, head: 0.1 };
// The photograph goes into Sami's notebook too: a small print of the frame.
function keepPhoto(g, id) {
  try {
    g.render(g.time);
    const src = g.R.canvas || document.querySelector('canvas');
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = Math.round((240 * src.height) / src.width);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    notePhoto(id, c.toDataURL('image/jpeg', 0.72));
  } catch {
    notePhoto(id);
  }
}

// What can be photographed after the wall (E1), and where.
const SPOTS = [
  ['balcony', XW.balcony, -260],
  ['torn', XW.torn, -220],
  ['view', XW.view, -140],
];

// The woman hanging laundry on what's left of her balcony, on its slab.
const BALC_Y = -224;
function hanger(g) {
  // standing on the first-floor slab, at full size
  const w = actor(g, 'woman', XW.balcony - 40, { f: 1, pose: { ...POSES.stand, torso: 0.15, head: 0.2, armN: 0.95, foreN: 1.2, armF: 0.85, foreF: 1.1 } });
  w.scripted = true;
  w.place(XW.balcony - 40, BALC_Y);
  return w;
}

export const ACT2W = {
  bounds: [-300, 50000],

  build(g) {
    const s = g.state;
    const L = g.level;
    const p = g.player;
    g.a = { part: 'witness', mem: null, k: 0, photos: [] };
    g.surface = (x) => (g.a.mem ? 'tile' : surfaceAt(x));
    addNotes(g, 'act2w');
    // the quarter in the evening: people at what's left of the day's work
    populate(g, [
      ['knead', 830, { f: 1 }],
      ['chat', 1460, { f: -1 }],
      ['generator', 2230, { f: 1 }],
      ['laundry', 4080, { f: 1 }],
      ['tap', 4260, { f: -1 }],
    ]);
    for (const id of ['torch', 'mirror', 'walkie']) if (!s.tools.includes(id)) s.tools.push(id);
    g.active = s.tools.includes('camera') ? 'camera' : 'torch';
    g.level.bounds = [STREET[0] - STREET[1], STREET[0] + STREET[1]];
    g.sound.ambience({ wind: 0.12, air: 0.3, crowd: 0.04, generator: 0.05, traffic: 0 }, 2);
    g.sound.life(0.2);
    g.sound.score?.mood('after', 3);
    s.photos ||= [];

    const look = (id, x, y, key, opts = {}) => L.add({ id, x, y, range: 120, look: true, label: ['تفحّص', 'Examine'], use: () => line(g, key), enabled: () => !g.a.mem && !g.locked, ...opts });
    L.add({ id: 'door', x: XW.umSaid, y: -110, range: 90, urgent: true, label: ['اطرق الباب', 'Knock'], box: [90, 190], by: 20, enabled: () => !g.a.mem && !g.a.metUmSaid && !g.locked, use: () => g.runner.run(this.umSaid(g)) });
    L.add({ id: 'bag', x: BAG_X, y: -40, range: 140, urgent: true, label: ['انظر في الشنطة', 'Look in the bag'], box: [60, 50], enabled: () => g.a.mem === 'umSaid' && g.a.bagOut && !g.a.bagSeen && !g.locked, use: () => (g.a.bagSeen = true) });
    look('oven', XW.bakery - 60, -80, 'oven', { box: [120, 110] });
    L.add({ id: 'bread', x: XW.bakery + 70, y: -110, range: 110, urgent: true, label: ['خذ الخبز', 'Take the bread'], box: [60, 60], enabled: () => !g.a.mem && g.a.bakerOffers && !g.a.ate && !g.locked, use: () => g.runner.run(this.bread(g)) });
    L.add({ id: 'wall', x: XW.wall, y: -60, range: 110, urgent: true, label: ['اجلس على الجدار', 'Sit on the wall'], box: [160, 80], enabled: () => !g.a.mem && g.a.ate && !g.a.sat && !g.locked, use: () => g.runner.run(this.wall(g)) });
    for (const [id, x, y] of SPOTS) {
      L.add({ id: `photo_${id}`, x, y, range: 170, urgent: true, label: ['صوّر', 'Photograph'], box: [140, 140], enabled: () => g.state.e_choice === 'camera' && !g.a.photos.includes(id) && !g.locked && !g.a.mem, use: () => g.runner.run(this.photo(g, id)) });
    }
    L.add({ id: 'sitWith', x: XW.balcony + 40, y: -80, range: 110, urgent: true, label: ['اجلس معها', 'Sit with her'], box: [80, 120], enabled: () => g.state.e_choice === 'people' && !g.a.satWith && !g.locked, use: () => g.runner.run(this.sitWith(g)) });
    L.add({ id: 'sack', x: XW.torn, y: -50, range: 110, urgent: true, label: ['ساعده', 'Help him'], box: [80, 80], enabled: () => g.state.e_choice === 'people' && g.a.satWith && !g.a.carried && !g.locked, use: () => g.runner.run(this.carry(g)) });

    // people: the woman who points the way; Abu Firas at his oven
    g.a.woman = actor(g, 'woman2', XW.woman, { f: -1, pose: { ...POSES.leanWall, head: 0.1 } });
    g.a.baker = actor(g, 'man3', XW.bakery + 110, { f: -1, o: { top: '#d8d0c0', beard: 'long', beardColor: '#cfc8bc' }, pose: { ...POSES.stand, torso: 0.25, armN: 0.9, foreN: 1.1 } });
    if (s.e_choice !== 'people') g.a.hanger = hanger(g);


    const cp = s.checkpoint;
    p.f = 1;
    if (cp === 'wallW') {
      g.a.metUmSaid = g.a.ate = true;
      addEchoes(g, 'act2', { x: 2370 });
      p.place(XW.wall - 400);
    } else p.place(XW.start + 60);
    g.runner.run(this.open(g, cp !== 'wallW'));
  },

  *open(g, first) {
    g.lock();
    g.fade = 1;
    if (first) {
      g.checkpoint('quarterW');
      g.text.titleCard(CARDS.open, 5);
      yield 2.4;
    } else yield 0.5;
    yield* fadeTo(g, 0, 2.2);
    g.lock(false);
    if (first) {
      yield 3;
      line(g, 'quiet');
    } else g.text.objective(OBJ.walk);
  },

  // 2B-1a: Um Said, just inside her door.
  *umSaid(g) {
    const a = g.a;
    const s = g.state;
    const p = g.player;
    a.metUmSaid = true;
    g.lock();
    g.text.objective(null);
    p.f = 1;
    g.sound.noise({ dur: 0.08, freq: 200, q: 1.4, vol: 0.4, type: 'lowpass' });
    yield* say(g, 'umSaid');
    yield* fadeTo(g, 1, 0.8);
    clearPeople(g);
    a.mem = 'umSaid';
    a.back = p.x;
    const [c] = UM_SAID;
    moveTo(g, UM_SAID, c - 260, { cam: { x: c, y: -150, view: 820 } });
    const her = actor(g, 'woman2', UM_SAID_SEAT[0], { f: -1, o: { top: '#3d3530', headColor: '#2a2420' }, pose: { ...POSES.sitChair, seat: -UM_SAID_SEAT[1], head: 0.1 } });
    g.sound.ambience({ wind: 0, air: 0.08, crowd: 0, generator: 0.02 }, 0.8);
    yield* fadeTo(g, 0, 0.8);
    yield* say(g, 'comeIn');
    g.roam(c - 330, UM_SAID_SEAT[0] - 74, { speed: 0.45 });
    yield* say(g, 'wentOut');
    yield* say(g, 'yes');
    yield* say(g, 'why');
    yield* say(g, 'wrong');
    yield 0.8;
    yield* say(g, 'whatSaw');
    yield* say(g, 'saw');
    yield 1.2;
    yield* say(g, 'bag');
    her.override = { ...POSES.sitChair, seat: -UM_SAID_SEAT[1], torso: 0.3, armN: 1.3, foreN: 1.1 };
    a.bagOut = true;
    g.lock(false);
    g.stanceLock = 'stand';
    g.gate = (m) => ((m > 0 && p.x > BAG_X - 8) || (m < 0 && p.x < c - 330) ? 0 : m * 0.5);
    yield () => a.bagSeen;
    g.gate = null;
    g.stanceLock = null;
    g.lock();
    yield* g.walkPlayer(BAG_X - 62);
    p.f = 1;
    p.override = { ...POSES.crouch, head: 0.3, armN: 1.0, foreN: 1.2 };
    // the exercise books: he can turn the pages himself
    g.offer({ label: ['قلّب الدفاتر', 'Turn the pages'], at: [BAG_X, -78], pose: (k) => ({ armN: 1.0 + 0.3 * Math.sin(k * Math.PI), foreN: 1.2 + 0.6 * Math.sin(k * Math.PI), head: 0.42 }), secs: 1.3, times: 5, on: () => g.sound.paper?.() });
    yield* say(g, 'bagLook');
    yield* say(g, 'takeIt');
    g.giveTool('camera');
    g.sound.cloth();
    p.override = { ...POSES.stand, armN: 0.9, foreN: 2.2, armF: 0.8, foreF: 2.1, head: 0.35 };
    g.offer({ label: ['امسح الشاشة', 'Wipe the screen'], pose: (k, t) => ({ armN: 0.95, foreN: 2.1 + Math.sin(t * 9) * 0.16 }), secs: 1.6, times: 3, on: () => g.sound.cloth() });
    yield* say(g, 'camera');
    p.override = null;
    her.override = { ...POSES.sitChair, seat: -UM_SAID_SEAT[1], head: 0.15 };
    g.roam(c - 330, UM_SAID_SEAT[0] - 74, { speed: 0.45 });
    yield 0.6;
    yield* say(g, 'mother');
    yield* say(g, 'dontKnow');
    her.override = { ...POSES.stand };
    yield* say(g, 'tellHer');
    s.um_ahmad_visited = false; // (pending: it can change later)
    yield 1;
    yield* fadeTo(g, 1, 0.9);
    clearPeople(g);
    a.mem = null;
    moveTo(g, STREET, XW.umSaid + 60);
    restoreWorkers(g);
    g.a.woman = null;
    g.a.hanger = hanger(g);
    g.a.baker = actor(g, 'man3', XW.bakery + 110, { f: -1, o: { top: '#d8d0c0', beard: 'long', beardColor: '#cfc8bc' }, pose: { ...POSES.stand, torso: 0.25, armN: 0.9, foreN: 1.1 } });
    addLetter(g, 1370, () => !a.mem);
    addEchoes(g, 'act2', { x: 2370 }); // between the bakery and the wall
    g.sound.ambience({ wind: 0.12, air: 0.3, crowd: 0.04 }, 0.8);
    a.k = 0.3;
    yield* fadeTo(g, 0, 0.9);
    g.text.objective(OBJ.walk);
    g.lock(false);
  },

  // 2B-1b: bread from animal feed, handed over a wall.
  *bread(g) {
    const a = g.a;
    const p = g.player;
    a.ate = true;
    g.lock();
    g.text.objective(null);
    p.f = 1;
    a.baker.f = -1;
    a.baker.override = { ...POSES.stand, armN: 1.35, foreN: 1.45 };
    yield* say(g, 'eat');
    p.override = { ...POSES.stand, armN: 1.3, foreN: 1.4 };
    yield 0.6;
    // two more are waiting along the wall: the bread goes from hand to hand
    const line2 = [actor(g, 'woman', p.x - 86, { f: 1 }), actor(g, 'kid2', p.x - 142, { f: 1, scale: 0.6 })];
    let given = 0;
    const pass = { label: ['مرّر رغيفاً', 'Pass a loaf along'], times: 2, secs: 1.7, pose: (k) => (k < 0.45 ? { armN: 1.45, foreN: 1.5 } : { armN: -0.5, foreN: -0.2, torso: -0.04 }), on: () => (p.rig.prop = (cc, hand) => flatLoaf(cc, hand)), mid: () => g.sound.cloth(), end: (n) => {
      p.rig.prop = null;
      const w = line2[given++];
      if (!w) return;
      w.arms = { armN: 0.7, foreN: 1.9 };
      w.rig.prop = (cc, hand) => flatLoaf(cc, hand);
      g.runner.run((function* () {
        yield 0.8;
        yield* g.walkNpc(w, STREET[0] - STREET[1] + 40, { speedScale: 0.5 });
        w.visible = false;
      })());
    } };
    yield* say(g, 'thanks');
    a.baker.override = { ...POSES.stand, torso: 0.25, armN: 0.9, foreN: 1.1 };
    a.grinding = true; // the hand mill, turning
    p.override = EATING;
    g.offer(pass);
    yield* say(g, 'price');
    p.override = { ...POSES.stand, head: 0.2 };
    yield 1.2;
    p.override = EATING;
    if (given === 0) g.offer(pass);
    else g.offer({ label: ['كل لقمة', 'Take a bite'], pose: (k) => (k < 0.5 ? { armN: 1.45, foreN: 2.85, head: 0.02 } : { armN: 1.0, foreN: 1.9, head: 0.12 }), secs: 1.5, times: 4 });
    yield* say(g, 'fills');
    yield 1;
    g.offer(null);
    // (whoever is still waiting is served by Abu Firas himself)
    for (const w of line2.slice(given)) g.runner.run((function* () {
      yield 1.5;
      yield* g.walkNpc(w, STREET[0] - STREET[1] + 40, { speedScale: 0.5 });
      w.visible = false;
    })());
    p.override = null;
    g.checkpoint('wallW');
    g.text.objective(OBJ.walk);
    g.lock(false);
  },

  // 2B-2: the wall of drawings; the camera; Choice E.
  *wall(g) {
    const a = g.a;
    const s = g.state;
    const p = g.player;
    a.sat = true;
    g.lock();
    g.text.objective(null);
    yield* g.walkPlayer(XW.wall - 20);
    p.f = 1;
    p.override = { ...POSES.sitLedge, seat: 46, head: 0.25, armN: 0.9, foreN: 1.9 };
    g.runner.run(tween(g, 'k', 0.65, 20));
    yield 1;
    g.offer({ label: ['مرّر يدك على الرسمة', 'Trace the drawing'], at: [XW.wall + 40, -150], pose: (k, t) => ({ torso: 0.02, armN: 1.7 + Math.sin(t * 3.2) * 0.16, foreN: 1.8 + Math.sin(t * 2.3 + 1) * 0.2, head: -0.1 }), secs: 2.6, times: 3, on: () => g.sound.noise({ dur: 1.1, freq: 1700, q: 0.7, vol: 0.015 }) });
    yield* say(g, 'graffiti');
    g.offer({ label: ['الصورة التالية', 'Next photo'], secs: 0.7, times: 8, pose: { armN: 0.95, foreN: 2.05 }, on: () => g.sound.click() });
    yield* say(g, 'scroll');
    yield 1;
    const i = yield* g.choose(null, [
      { ar: 'صوّر', en: 'Use the camera' },
      { ar: 'الناس أهم', en: 'The people matter more' },
    ]);
    s.choices.push(`E${i + 1}`);
    if (i === 0) {
      s.e_choice = 'camera';
      s.documented = true;
      // the first photograph: the wall itself
      p.override = { ...POSES.sitLedge, seat: 46, armN: 1.85, foreN: 2.95, armF: 1.7, foreF: 2.9, head: 0.05 };
      yield 0.8;
      shutter(g);
      s.photos.push('wall');
      a.photos.push('wall');
      keepPhoto(g, 'wall');
      yield 1.4;
      g.text.objective(OBJ.photos);
    } else {
      s.e_choice = 'people';
      s.documented = false;
      s.compassion = (s.compassion || 0) + 1;
      g.sound.cloth(); // the camera into the bag, the zip
      g.sound.noise({ dur: 0.35, freq: 3000, q: 0.8, vol: 0.06 });
      g.active = 'torch';
      yield 1.4;
      g.text.objective(OBJ.people);
      // someone to sit with, someone to help: the woman from the balcony
      // has come down to the ledge below it
      if (a.hanger) {
        a.hanger.visible = false;
        g.npcs = g.npcs.filter((w) => w !== a.hanger);
        a.hanger = null;
      }
      a.sitter = actor(g, 'woman', XW.balcony + 90, { f: -1, pose: { ...POSES.sitLedge, seat: 44, head: 0.2 } });
      a.carrier = actor(g, 'man3', XW.torn + 60, { f: -1, o: { top: '#d8d0c0', beard: 'long', beardColor: '#cfc8bc' }, pose: { ...POSES.squat, armN: 1.3, foreN: 1.3 } });
    }
    writeSave(s);
    p.override = null;
    g.lock(false);
  },

  // Through the finder: the arrows move the frame, up and down too, and
  // Interact takes it. What's in it is what's kept. (Left alone, he takes it
  // himself after a while.)
  *aim(g, x, y) {
    const { input } = g;
    const F = { x: x + (g.player.x < x ? -90 : 90), y: y + 20, view: 620 };
    const t0 = g.time;
    let last = g.time;
    let shot = false;
    g.still = true;
    g.player.visible = false; // (we're at his eye)
    g.camOverride = () => ({ x: F.x + Math.sin(g.time * 0.9) * 2.5, y: F.y + Math.sin(g.time * 1.3) * 2, view: F.view });
    document.getElementById('stage').classList.add('finder');
    g.offer({ label: ['التقط الصورة', 'Take the picture'], at: () => [g.cam.x, g.cam.y + g.cam.view * 0.13], secs: 0.1, on: () => (shot = true) });
    yield () => {
      const dt = g.time - last;
      last = g.time;
      const dx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
      const dy = (input.held('crouch') ? 1 : 0) - (input.held('jump') ? 1 : 0);
      F.x = Math.min(x + 260, Math.max(x - 260, F.x + dx * 170 * dt));
      F.y = Math.min(y + 90, Math.max(y - 110, F.y + dy * 130 * dt));
      return shot || g.time - t0 > 16;
    };
    g.offer(null);
    g.still = false;
  },

  // E1: a photograph.
  *photo(g, id) {
    const a = g.a;
    const s = g.state;
    const p = g.player;
    g.lock();
    p.vx = 0;
    const spot = SPOTS.find((q) => q[0] === id);
    // not from inside someone else's place
    const by = g.npcs.find((w) => w.visible && Math.abs(w.x - p.x) < 50 && Math.abs(w.y - p.y) < 40);
    if (by) yield* g.standBy(by, { gap: 66 });
    p.f = spot[1] >= p.x ? 1 : -1;
    p.override = CAMERA_UP;
    yield 0.5;
    yield* this.aim(g, spot[1], spot[2]);
    shutter(g);
    a.photos.push(id);
    s.photos.push(id);
    keepPhoto(g, id);
    yield 0.5;
    document.getElementById('stage').classList.remove('finder');
    p.visible = true;
    g.camOverride = null;
    yield 0.5;
    p.override = null;
    if (SPOTS.every((q) => a.photos.includes(q[0]))) g.text.objective(null);
    g.lock(false);
  },

  // E2: sitting with someone, listening.
  *sitWith(g) {
    const a = g.a;
    const p = g.player;
    a.satWith = true;
    g.lock();
    g.text.objective(null);
    yield* g.walkPlayer(XW.balcony + 30);
    p.f = 1;
    p.override = { ...POSES.sitLedge, seat: 44, head: 0.25, armN: 0.5, foreN: 1.0 };
    yield 1.5;
    yield* say(g, 'son');
    g.offer({ label: ['أصغِ إليها', 'Lean in and listen'], pose: { torso: 0.3, head: 0.12, armN: 0.75, foreN: 1.5, armF: 0.7, foreF: 1.45 }, hold: true, times: Infinity, quiet: true });
    yield 4; // he listens; she goes on; the shadows lengthen
    g.runner.run(tween(g, 'k', 0.8, 8));
    yield 3;
    p.override = null;
    g.lock(false);
  },
  // E2: a sack of flour, carried between them.
  *carry(g) {
    const a = g.a;
    const p = g.player;
    a.carried = true;
    g.lock();
    yield* say(g, 'carry');
    p.override = { ...POSES.squat };
    a.carrier.override = { ...POSES.squat };
    yield 1;
    p.override = null;
    a.carrier.override = null;
    p.carry = true;
    a.carrier.arms = { armN: 0.8, foreN: 1.4 };
    // the weight between them: he walks it, the old man ahead
    g.stanceLock = 'stand';
    g.gate = (m) => Math.max(0, m) * 0.8;
    g.lock(false);
    g.prompt('right', 'احملاه معاً', 'Carry it together');
    yield () => {
      a.carrier.goal = Math.min(XW.torn + 332, Math.max(a.carrier.x, p.x + 72));
      a.carrier.goalOpts = { speedScale: 0.6 };
      return p.x > XW.torn + 250;
    };
    g.prompt(null);
    g.gate = null;
    g.stanceLock = null;
    g.lock();
    yield 1;
    p.carry = false;
    a.carrier.arms = null;
    g.lock(false);
  },

  // 2B-3: Abu Yazan, with the lighter and the journal.
  *lighter(g) {
    const a = g.a;
    const s = g.state;
    const p = g.player;
    a.gotLighter = true;
    g.lock();
    g.text.objective(null);
    p.vx = 0;
    const abu = actor(g, 'abuyazan', XW.alley + 260, { f: -1 });
    g.runner.run(g.walkNpc(abu, p.x + 70, { speedScale: 0.6 }));
    yield* say(g, 'sami');
    yield () => abu.goal === null;
    abu.f = -1;
    p.f = 1;
    g.roam(p.x - 170, p.x + 14, { who: abu });
    yield* say(g, 'uncle');
    abu.override = { ...POSES.stand, armN: 1.2, foreN: 1.4 };
    yield* say(g, 'gave');
    g.giveTool('lighter');
    g.giveTool('journal');
    s.ahmad_journal = true;
    g.sound.cloth();
    // Ahmad's lighter: the lid, the wheel, a flame or not
    g.offer(LIGHTER(g));
    yield* say(g, 'lighter');
    abu.override = null;
    yield 1;
    yield* say(g, 'stillDoesnt');
    yield 3; // Sami doesn't answer; Abu Yazan doesn't press
    yield* this.finish(g);
  },

  *finish(g) {
    const s = g.state;
    const a = g.a;
    s.completed = true;
    writeSave(s);
    g.lock();
    const t0 = g.time;
    yield () => {
      a.endFade = Math.min(1, (g.time - t0) / 2.5);
      return a.endFade >= 1;
    };
    g.fade = 1;
    g.sound.ney(196, 10, 0.16);
    g.text.titleCard(CARDS.close, 6);
    yield 6.5;
    g.onEnd?.(s);
  },

  update(g, dt) {
    g.sound.zone?.('act2w', g.player.x); // the sound of each stretch of street
    const a = g.a;
    const p = g.player;
    g.lastDt = dt;
    tickLife(g, false);
    // she pegs out the washing: reach to the line, a pause, again
    if (a.hanger) {
      const r = 0.5 + 0.5 * Math.sin(g.time * 1.3);
      a.hanger.override = { ...POSES.stand, torso: 0.12 + 0.08 * r, head: 0.2, armN: 0.7 + 0.45 * r, foreN: 1.0 + 0.35 * r, armF: 0.6 + 0.4 * r, foreF: 0.95 + 0.3 * r };
    }
    if (a.mem || g.locked) return;
    a.k = Math.max(a.k, Math.min(0.9, (p.x - XW.start) / (XW.end - XW.start) * 0.85));
    if (a.woman && !a.saidWay && Math.abs(p.x - XW.woman) < 170) {
      a.saidWay = true;
      a.woman.f = p.x < a.woman.x ? -1 : 1;
      line(g, 'directions');
      g.text.objective(OBJ.find);
    }
    if (a.metUmSaid && !a.bakerOffers && Math.abs(p.x - (XW.bakery + 70)) < 200) {
      a.bakerOffers = true;
      a.baker.f = -1;
      a.baker.override = { ...POSES.stand, armN: 1.35, foreN: 1.45 }; // a piece of bread, held out
    }
    if (a.grinding && g.time > (a.nextGrind || 0) && Math.abs(p.x - XW.bakery) < 700) {
      a.nextGrind = g.time + 0.9;
      g.sound.noise({ dur: 0.7, freq: 260, q: 0.7, vol: 0.06, type: 'lowpass', pan: g.sound.panFor(XW.bakery) });
    }
    // the street goes no further than the wall until he has sat there
    if (!a.sat && p.x > XW.wall + 160) {
      p.x = XW.wall + 160;
      p.vx = Math.min(0, p.vx);
    }
    if (a.sat && !a.gotLighter && p.x > XW.alley - 60) g.runner.run(this.lighter(g));
  },

  useTool(g, id) {
    if (id === 'camera') {
      if (g.state.e_choice === 'camera') shutter(g);
      else line(g, 'scroll');
    } else if (id === 'lighter') g.sound.click();
  },

  drawProps(R, g) {
    drawNotes(R, g, 'act2w');
  },

  draw(R, g) {
    if (g.a.mem === 'umSaid') return drawUmSaidRoom(R, g, { t: g.time, bag: g.a.bagOut ? 1 : 0 });
    drawQuarter(R, g, { k: g.a.k, t: g.time });
  },

  look(g) {
    const l = g.a.mem === 'umSaid' ? umSaidLook(g) : quarterLook(g, g.a.k);
    return { ...l, fade: Math.max(l.fade || 0, g.a.endFade || 0) };
  },
};

// Ahmad's lighter in his hand, opened and struck; and his journal.
export const LIGHTER = (g) => ({ label: ['اقدح الولّاعة', 'Strike the lighter'], secs: 1.4, times: Infinity, pose: { armN: 0.85, foreN: 2.0, head: 0.3 }, on: () => g.sound.click(), mid: () => {
  g.sound.noise({ dur: 0.09, freq: 4200, q: 1.2, vol: 0.1 });
  g.sound.noise({ dur: 0.7, freq: 700, q: 0.5, vol: 0.02 });
} });
export const JOURNAL_PAGES = (g) => ({ label: ['قلّب الدفتر', 'Turn a page'], secs: 1.3, times: Infinity, pose: (k) => ({ armN: 0.75 + 0.22 * Math.sin(k * Math.PI), foreN: 1.9 + 0.3 * Math.sin(k * Math.PI), armF: 0.7, foreF: 1.9, head: 0.38 }), on: () => g.sound.paper?.() });

// A round of flat bread in the hand.
function flatLoaf(c, h) {
  c.save();
  c.translate(h[0] + 3, h[1] + 1);
  c.rotate(0.25);
  c.fillStyle = '#8f7c62';
  c.beginPath();
  c.ellipse(0, 0, 15, 4.5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,240,214,0.28)';
  c.beginPath();
  c.ellipse(-2, -1.4, 11, 2.2, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// The camera's shutter: small, precise, mechanical; a soft flash of white.
function shutter(g) {
  g.sound.noise({ dur: 0.03, freq: 5200, q: 1.5, vol: 0.16 });
  g.sound.noise({ when: g.sound.t + 0.07, dur: 0.04, freq: 3400, q: 1.5, vol: 0.12 });
  g.a.flashAt = g.time;
}
