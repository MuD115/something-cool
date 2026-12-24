// The trailer's own score, in Bayati on D: Ahmad's theme on a ney, an oud, a low drone.
import { launch } from '../../tests/harness.mjs';
import { at, TOTAL } from './cut.mjs';import fs from 'node:fs';
const A={};for(const k of ['walk','school','part','tonight','strike','news','hour','lanes','kerb','night','cloth','damascus','eid','protest','azan','five','east','class','title'])A[k]=at(k);
const t=await launch();const {page}=await t.open({});
const b64=await page.evaluate(async([A,T])=>{
const SR=48000,c=new OfflineAudioContext(2,Math.ceil(SR*T),SR);
const D=146.83,Ed=D*Math.pow(2,1.5/12),F=174.61,G=196,Af=207.65,AA=220,Bb=233.08,C5=261.63;
// a room: noise falling away over three seconds
const ir=c.createBuffer(2,SR*3.2,SR);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let lp=0;for(let i=0;i<d.length;i++){const n=(Math.random()*2-1)*Math.pow(1-i/d.length,2.6);lp+=(n-lp)*(.5-.35*i/d.length);d[i]=lp}}
const rev=c.createConvolver();rev.buffer=ir;const wet=c.createGain();wet.gain.value=.75;const dry=c.createGain();const comp=c.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3;const master=c.createGain();master.gain.value=1.5;
dry.connect(comp);rev.connect(wet).connect(comp);comp.connect(master).connect(c.destination);
const send=(n,k=.5)=>{n.connect(dry);const g=c.createGain();g.gain.value=k;n.connect(g).connect(rev)};
const nb=c.createBuffer(1,SR*4,SR);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
const noise=(t0,dur,f,q,v,type='bandpass',a=.1,r=.4)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+a);g.gain.setValueAtTime(v,Math.max(t0+a,t0+dur-r));g.gain.linearRampToValueAtTime(0,t0+dur);s.connect(fl).connect(g);send(g,.4);s.start(t0,Math.random()*2);s.stop(t0+dur+.1);return g};
const ney=(t0,f,dur,v=1,br=1)=>{const g=c.createGain();const a=Math.min(.22,dur*.3);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.18*v,t0+a);g.gain.linearRampToValueAtTime(.145*v,t0+dur*.7);g.gain.linearRampToValueAtTime(0,t0+dur+.18);
 const lfo=c.createOscillator();lfo.frequency.value=5.1;const lg=c.createGain();lg.gain.setValueAtTime(0,t0);lg.gain.linearRampToValueAtTime(f*.007,t0+Math.min(dur,.9));lfo.connect(lg);lfo.start(t0);lfo.stop(t0+dur+.3);
 for(const [m,k,ty] of [[1,1,'sine'],[2,.34*br,'sine'],[3,.16*br,'sine'],[4,.05*br,'sine']]){const o=c.createOscillator();o.type=ty;o.frequency.setValueAtTime(f*m*.985,t0);o.frequency.linearRampToValueAtTime(f*m,t0+.09);lg.connect(o.frequency);const og=c.createGain();og.gain.value=k;o.connect(og).connect(g);o.start(t0);o.stop(t0+dur+.3)}
 send(g,.7);noise(t0,dur+.1,f*2.2,1.4,.028*v,'bandpass',.05,.2)};
const oud=(t0,f,v=1)=>{const N=Math.round(SR/f),L=SR*2.6,b=c.createBuffer(1,L,SR),d=b.getChannelData(0);let p=new Float32Array(N);for(let i=0;i<N;i++)p[i]=(Math.random()*2-1)*(i<N*.5?1:.5);let q=0;for(let i=0;i<L;i++){const j=i%N,k=(j+1)%N;d[i]=p[j];p[j]=.4975*(p[j]+p[k])}
 const s=c.createBufferSource();s.buffer=b;const fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=1500+f*3;const bd=c.createBiquadFilter();bd.type='peaking';bd.frequency.value=230;bd.gain.value=5;const g=c.createGain();g.gain.value=.62*v;s.connect(fl).connect(bd).connect(g);send(g,.35);s.start(t0)};
const sub=(t0,dur,f,v,a=2,r=3)=>{const g=c.createGain();g.gain.setValueAtTime(0,t0);v*=.48;g.gain.linearRampToValueAtTime(v,t0+a);g.gain.setValueAtTime(v,Math.max(t0+a,t0+dur-r));g.gain.linearRampToValueAtTime(0,t0+dur);for(const [m,k] of [[1,1],[1.0012,.35],[2,.22],[3,.07]]){const o=c.createOscillator();o.type='sine';o.frequency.value=f*m;const og=c.createGain();og.gain.value=k;o.connect(og).connect(g);o.start(t0);o.stop(t0+dur+.1)}send(g,.3)};
const boom=(t0,v=1)=>{const o=c.createOscillator();o.frequency.setValueAtTime(92,t0);o.frequency.exponentialRampToValueAtTime(29,t0+.9);const g=c.createGain();g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.62*v,t0+.012);g.gain.exponentialRampToValueAtTime(.001,t0+2.6);o.connect(g);send(g,.7);o.start(t0);o.stop(t0+2.8);noise(t0,1.8,380,.4,.5*v,'lowpass',.006,1.7)};
const drum=(t0,v=1)=>{const o=c.createOscillator();o.frequency.setValueAtTime(110,t0);o.frequency.exponentialRampToValueAtTime(58,t0+.16);const g=c.createGain();g.gain.setValueAtTime(.42*v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.55);o.connect(g);send(g,.5);o.start(t0);o.stop(t0+.6);noise(t0,.12,900,.8,.07*v,'bandpass',.003,.1)};
const TH=[[AA,1],[D*2,1.5],[Ed*2,.5],[F*2,2],[Ed*2,.5],[D*2,.5],[C5,.5],[Bb,.5],[AA,1],[D*2,3]];
const theme=(t0,tempo,v,br=1,up=1,from=0,to=TH.length)=>{let b=0;TH.forEach(([f,d],i)=>{if(i>=from&&i<to){ney(t0+b*tempo,f*up,d*tempo*.96,v,br);}if(i>=from)b+=d});return t0+b*tempo};
// 1. an ordinary afternoon: wind, a few notes on the oud
noise(0,A.strike,520,.5,.02,'bandpass',2,1);
sub(0,A.part+2,D/2,.09,3,3);
const O=[D,AA,D*2,AA,F,AA,Ed*1,AA];for(let i=0;i*.62<A.part-A.walk+3;i++){oud(A.walk+i*.62,O[i%8],.55+(i%4===0?.35:0))}
theme(A.walk+2.4,.62,.7,.8);
// 2. they part; the line of the theme that climbs and doesn't come home
ney(A.part+1.2,AA,1.2,.7,.7);ney(A.part+2.5,D*2,2.2,.8,.7);
ney(A.tonight+.4,Ed*2,2.8,.55,.5);oud(A.tonight+.4,D/1,.9);oud(A.tonight+1.9,AA/2,.7);
// 3. the strike, the news, and nothing
boom(A.strike+.05,1);boom(A.strike+1.7,.55);
{const o=c.createOscillator();o.frequency.value=3150;const g=c.createGain();g.gain.setValueAtTime(0,A.strike+.3);g.gain.linearRampToValueAtTime(.016,A.strike+1.4);g.gain.linearRampToValueAtTime(.006,A.news+4);g.gain.linearRampToValueAtTime(0,A.hour);o.connect(g).connect(dry);o.start(A.strike+.3);o.stop(A.hour+.1)}
sub(A.news-.5,A.hour-A.news+3,D/4*1.0,.22,2.5,2.5);
for(let i=0;i<8;i++){drum(A.news+.5+i*.86,.32*(i%2?.6:1))}
ney(A.news+4.2,D,2.6,.45,.3);
// 4. the evening's three ways: a pulse
sub(A.hour,A.night-A.hour+2,D/2,.13,1,2);
for(let i=0;A.hour+1+i*.6<A.night;i++){drum(A.hour+1+i*.6,[1,.35,.5,.35,.8,.35][i%6]*.75);oud(A.hour+1+i*.6,[D,D,F,Ed,D,C5/2][i%6],.7)}
ney(A.lanes+.3,F*2,1.6,.6);ney(A.lanes+2,Ed*2,1.2,.6);ney(A.lanes+3.4,D*2,2.4,.7);ney(A.kerb-.2,Bb,1.6,.6);ney(A.kerb+1.4,AA,2.2,.6);
// 5. the night: low, wide; the memories lift it
sub(A.night,A.azan-A.night+2,D/2,.11,1.5,3);noise(A.night,A.azan-A.night+6,300,.6,.018,'bandpass',2,3);
boom(A.night+.1,.42);
for(const [k,f] of [[.5,D],[2,AA/1],[3.6,Bb],[5.2,AA],[6.8,G],[8.4,F]])oud(A.cloth+k-.4,f,.75);
ney(A.cloth+1,AA/1,2.4,.5,.5);ney(A.cloth+4,Bb,2,.5,.5);
{const s=A.damascus;for(let i=0;s+i*.36<A.azan-.3;i++){oud(s+i*.36,[D,F,AA,D*2,AA,F,G,Bb][i%8],.62+(i%4?0:.3));if(i%4===0)drum(s+i*.36,.5)}theme(s,.56,.95,1.3)}
// 6. dawn: a voice alone over the town (a ney, very far)
sub(A.azan,A.five-A.azan+3,D/2,.08,2,3);
for(const [k,f,d] of [[.8,D*2,1.6],[2.5,F*2,.5],[3,G*2,2.4],[5.6,F*2,.5],[6.1,Ed*2,.6],[6.8,D*2,2.6]])ney(A.azan+k,f,d,.55,.4);
// 7. five endings: the whole theme, home at last on the title
sub(A.five,T-A.five,D/2,.15,2,4);
{const s=A.five+1,tm=(A.title-s)/8;let n=0;for(let i=0;s+i*.52<A.title+.1;i++){oud(s+i*.52,[D,AA,D*2,F*1,G,D*2,AA,Ed][i%8],.7+(i%4?0:.3));if(i%4===0)drum(s+i*.52,.7);}
theme(s,tm,1,1.4);theme(s,tm,.4,.6,.5)}
boom(A.title,.5);for(const [i,f] of [D/2,AA/2,D,AA,D*2].entries())oud(A.title+.02+i*.11,f,1);
ney(A.title+1.2,D*2,3.6,.6,.8);ney(A.title+1.2,AA,3.6,.3,.6);
const buf=await c.startRendering();const L=buf.getChannelData(0),R=buf.getChannelData(1);let pk=0;for(let i=0;i<L.length;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));const k=.89/pk;const out=new Int16Array(L.length*2);const fo=SR*2;for(let i=0;i<L.length;i++){const f=Math.min(1,(L.length-i)/fo);out[i*2]=L[i]*k*f*32767;out[i*2+1]=R[i]*k*f*32767}
const u=new Uint8Array(out.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},[A,TOTAL]);
fs.writeFileSync(process.argv[2] || 'music.raw',Buffer.from(b64,'base64'));await t.close();
