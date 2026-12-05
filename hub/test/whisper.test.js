/* Lekir Hub · ujian transkrip mesyuarat dengan whisper palsu. */
'use strict';
const os=require('os'),path=require('path'),fs=require('fs');
const DATA=fs.mkdtempSync(path.join(os.tmpdir(),'lw-')); process.env.LEKIR_HUB_DATA=DATA; process.env.HOME=DATA;
const H=path.join(__dirname,'..')+path.sep; const assert=require('assert');
const config=require(H+'src/config'); config.load();
const {Whisper}=require(H+'src/whisper');
const w=new Whisper(config.get,console.log);
fs.mkdirSync(path.join(w.dir,'bin'),{recursive:true});
const fake=path.join(w.dir,'bin','whisper-cli');
if (process.platform==='win32') { console.log('langkau di Windows'); process.exit(0); }
fs.writeFileSync(fake,`#!/bin/sh
echo "[00:00:00.000 --> 00:00:04.500]   Assalamualaikum semua, kita mula meeting."
echo "[00:00:04.500 --> 00:00:09.000]   Okay so the first item is the budget."
echo "[00:00:09.000 --> 00:00:10.000]   [BLANK_AUDIO]"
`); fs.chmodSync(fake,0o755);
fs.writeFileSync(w.modelPath(),'x');
const got=[]; w.on('segments',m=>got.push(...m.segments));
w.on('done',m=>console.log('done',m));
(async()=>{
  w.start({id:'x',title:'Mesyuarat Bajet'});
  const sec=s=>Buffer.alloc(16000*2*s).toString('base64');
  for(let i=0;i<14;i++) w.chunk({id:'x',seq:i,data:sec(5)}); // 70s
  w.chunk({id:'x',seq:3,data:sec(5)}); // duplicate ignored
  const r=await w.stop({id:'x'});
  console.log(got.length,'segments', got.slice(0,3));
  const txt=fs.readFileSync(r.file,'utf8'); console.log(txt.split('\n').slice(0,6).join('\n'));
  console.log(fs.readFileSync(r.file.replace('.txt','.srt'),'utf8').split('\n').slice(0,8).join('\n'));
  assert.strictEqual(got.length,6); assert.ok(txt.includes('Assalamualaikum')); assert.strictEqual(w.list().length,1); console.log('\nUJIAN WHISPER LULUS');
})();
