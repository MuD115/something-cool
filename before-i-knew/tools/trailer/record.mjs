// Records shots from the game, frame by frame: node record.mjs <folder> [shot …]
import { launch, pool } from '../../tests/harness.mjs';
import { SHOTS } from './shots.mjs';import fs from 'node:fs';
const FPS=24,out=process.argv[2],only=process.argv.slice(3);const t=await launch();
await pool(SHOTS.filter(s=>!only.length||only.includes(s[0])).map(([id,fn,cp,ex,at,len,cam])=>async()=>{const d=`${out}/${id}`;fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d,{recursive:true});
const {page,ctx,errors}=await t.open({width:1600,height:670,storage:{'before-i-knew:settings:v1':{version:2,quality:'high'}}});
await page.addScriptTag({path:new URL('../../tests/bot.js', import.meta.url).pathname});
await page.evaluate(async([fn,cp,ex])=>{const f=window.game[fn];fn==='startAct3'?f(cp,null,ex):f(cp,ex);await new Promise(r=>setTimeout(r,300));window.bot.begin({dt:1/24})},[fn,cp,ex]);
await page.evaluate(n=>window.bot.run(n),at);
await page.evaluate(([cam,len])=>{const g=window.game.game;g.drawOutline=()=>{};if(cam){const c={...g.cam},t0=g.time;const base=g.camOverride;g.camOverride=()=>{const u=Math.min(1,(g.time-t0)/len);const k=u*u*(3-2*u);return {x:c.x+cam.x*k,y:c.y+(1-(1+(cam.k-1)*k))*40,view:c.view*(1+(cam.k-1)*k)}}}},[cam,len]);
const N=Math.round(len*FPS);
for(let i=0;i<N;i+=6){const fr=await page.evaluate(n=>{const g=window.game.game;const o=[];for(let i=0;i<n;i++){window.bot.run(1/24);g.render(g.time);o.push(g.R.canvas.toDataURL('image/jpeg',.94).slice(23))}return o},Math.min(6,N-i));fr.forEach((b,j)=>fs.writeFileSync(`${d}/${String(i+j).padStart(4,'0')}.jpg`,Buffer.from(b,'base64')))}
console.log(id,N,errors.length?errors:'');await ctx.close()}),3);await t.close();
