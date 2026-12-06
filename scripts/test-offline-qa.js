/* Ujian bank soal jawab offline Lekir: node scripts/test-offline-qa.js */
'use strict';
global.window = global;
const fs = require('fs');
window.L = { S: { userName: 'Aziz', botName: 'Lekir', uiLang: 'ms' }, version: '1.1.0', normalize: s => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(), fmtTime12: d => '3:00 PTG', fmtDate: d => 'Sabtu, 5 Disember' };
for (const f of ['offline-qa.js', 'qa/chat.js', 'qa/knowledge.js', 'qa/lekir.js']) eval(fs.readFileSync(require('path').join(__dirname, '..', 'app', 'js', f), 'utf8'));
console.log('entries', L.qa.count());
const should = ['apa khabar lekir', 'Lekir camne hari ni', 'how r u', 'aku bosan gila', 'saya stress la kerja banyak', 'cerita lawak sikit', 'bagi teka teki', 'siapa buat kau', 'who made you', 'bila malaysia merdeka', 'ibu negara malaysia apa', 'berapa negeri dalam malaysia', 'gunung paling tinggi kat malaysia', 'cara set alarm', 'macam mana nak set timer', 'apa kau boleh buat', 'how do i pair with my pc', 'terima kasih lekir', 'tq', 'selamat malam', 'good morning lekir', 'kenapa langit biru', 'nama kau siapa', 'umur kau berapa', 'apa itu pomodoro', 'boleh guna skill claude tak', 'tak boleh tidur la', 'i love you lekir', 'why is the sky blue', 'tell me a joke', 'thank you', 'reboot tu apa'];
const shouldNot = ['siapa perdana menteri malaysia sekarang', 'berapa harga emas hari ini', 'tulis emel kepada bos saya tentang cuti esok', 'apa beza python dan javascript', 'terangkan teori relativiti einstein', 'what is the weather in tokyo', 'how to cook rendang daging', 'berapa jauh kl ke penang', 'who won the world cup 2022', 'tolong buat ringkasan laporan harian offshore', 'saya nak beli phone baru cadangkan', 'apa itu blockchain', 'siapa jebat', 'kira 25 darab 17', 'translate selamat pagi ke jepun', 'open youtube on my pc', 'berapa kalori nasi lemak', 'apa maksud perkataan serendipity', 'buat pantun tentang kucing oyen', 'tukar lagu'];
let ok = 0;
for (const q of should) { const r = L.qa.match(q, {}); const d = L.qa.match(q, { debug: true, min: 0 }); if (r) ok++; console.log(r ? '✓' : '✗', q.padEnd(42), r ? `${r.score} ${r.id} ${r.lang} → ${r.text.slice(0, 50)}` : `(best ${d && d.score != null ? d.score.toFixed(2) : '-'} ${d ? d.id : '-'})`); }
let bad = 0;
console.log('--- tidak patut padan ---');
for (const q of shouldNot) { const r = L.qa.match(q, {}); const d = L.qa.match(q, { debug: true, min: 0 }); if (r) bad++; console.log(r ? '✗ SALAH' : '✓', q.padEnd(46), r ? `${r.score} ${r.id} → ${r.text.slice(0, 40)}` : `(best ${d && d.score != null ? d.score.toFixed(2) : '-'} ${d ? d.id : '-'})`); }
console.log(`padan ${ok}/${should.length}, salah padan ${bad}/${shouldNot.length}`);
const more = ['assalamualaikum lekir', 'hai', 'kau sihat tak hari ni', 'saya sedih sangat hari ni', 'i am so tired', 'motivate me please', 'pantun satu', 'fakta menarik', 'kau robot ke manusia', 'favorite food kau apa', 'bila hari malaysia', 'apa mata wang malaysia', 'nombor kecemasan malaysia', 'berapa planet dalam sistem suria', 'siapa manusia pertama jejak bulan', 'how many bones in human body', 'nak tukar gaya mata', 'cara tukar bahasa ke english', 'apa itu hub pc', 'macam mana rakam mesyuarat', 'boleh offline tak', 'versi lekir berapa', 'siapa design lekir', 'bye lekir', 'saya dah balik rumah', 'hahaha', 'okay', 'apa makna nama lekir', 'cara hantar emel', 'what can you do'];
console.log('--- tambahan ---'); let m2 = 0;
for (const q of more) { const r = L.qa.match(q, {}); const d = L.qa.match(q, { debug: true, min: 0 }); if (r) m2++; console.log(r ? '✓' : '✗', q.padEnd(40), r ? `${r.score} ${r.id} ${r.lang} → ${r.text.slice(0, 45)}` : `(best ${d && d.score != null ? d.score.toFixed(2) : '-'} ${d ? d.id : '-'})`); }
console.log(`tambahan ${m2}/${more.length}`);

/* ada internet: soalan lain mesti ke AI, bukan dijawab bank offline (laporan pemilik: "cakap lain, dia jawab lain") */
const strictNot = ['hari ni cuaca macam mana', 'cuaca esok macam mana', 'apa berita hari ni', 'what is the weather today', 'what is the news today', 'awak faham tak apa saya cakap', 'macam mana nak masak nasi lemak', 'berapa suhu sekarang', 'kenapa phone saya lambat', 'awak dah connect dengan pc', 'dah connect ke pc belum', 'connect ke belum ke pc'];
let sb = 0; console.log('--- ada internet: tidak patut padan ---');
for (const q of strictNot) { const r = L.qa.match(q, { online: true }); if (r) sb++; console.log(r ? '✗ SALAH' : '✓', q.padEnd(40), r ? `${r.score} ${r.id}` : ''); }
if (sb) { console.error('Padanan ketat (online) tersalah padan'); process.exit(1); }

const total = L.qa.count();
if (total < 250) { console.error('Bank kurang daripada 250:', total); process.exit(1); }
if (bad > 0) { console.error('Ada soalan yang tersalah padan'); process.exit(1); }
if (ok < should.length * 0.9 || m2 < more.length * 0.85) { console.error('Kadar padanan terlalu rendah'); process.exit(1); }
console.log('UJIAN BANK OFFLINE LULUS');
