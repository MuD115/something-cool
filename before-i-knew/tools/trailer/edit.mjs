// Cuts the shots and cards together over the score, in the working folder.
import { CUT, TOTAL } from './cut.mjs';import { execFile } from 'node:child_process';import { promisify } from 'node:util';import fs from 'node:fs';
const ex=promisify(execFile);fs.rmSync('seg',{recursive:true,force:true});fs.mkdirSync('seg');const F=24;
const run=async([c,i])=>{const id=c.clip||c.card,n=Math.round(c.s*F),o=`seg/${String(i).padStart(2,'0')}.mp4`;const inp=c.clip?['-framerate',F,'-i',`rec/${id}/%04d.jpg`]:['-loop','1','-framerate',F,'-i',`cards/${id}.png`];
const fades=c.card?`,fade=in:0:16,fade=out:${n-14}:14`:['walk','news','azan'].includes(id)?`,fade=in:0:14`:id==='part'?`,fade=out:${n-18}:18`:id==='wolf'?`,fade=out:${n-20}:20`:'';
await ex('ffmpeg',['-v','error','-y',...inp.map(String),'-frames:v',n,'-vf',`tpad=stop_mode=clone:stop=${F},hqdn3d=2.5:2:5:4,scale=1600:-2,pad=1600:900:(ow-iw)/2:(oh-ih)/2:color=0x060504,setsar=1${fades},format=yuv420p`,'-c:v','libx264','-crf','14','-preset','ultrafast','-r',F,o].map(String))};
const q=CUT.map((c,i)=>[c,i]);await Promise.all([0,1].map(async()=>{while(q.length)await run(q.shift())}));
fs.writeFileSync('seg/l.txt',CUT.map((_,i)=>`file '${String(i).padStart(2,'0')}.mp4'`).join('\n'));
await ex('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i','seg/l.txt','-i','music.wav','-c:v','libx264','-crf','23','-maxrate','2300k','-bufsize','5000k','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart','trailer.mp4']);console.log(TOTAL);
