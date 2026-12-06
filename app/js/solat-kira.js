/* Lekir · kiraan waktu solat dalam peranti (kaedah JAKIM) + kiblat.
   Diambil daripada modul waktu.js app Miftah milik Aziz Mohamad: jadual zon JAKIM (titik wakil anggaran),
   kiraan astronomi (Subuh 20°, Isyak 18°, Asar bayang 1x, ihtiyati +2 minit, syuruk -2 minit) dan arah kiblat.
   Dipakai sebagai SANDARAN bila data rasmi e-Solat JAKIM tidak dapat dimuat (beza 1 hingga 2 minit). */
(function () {
'use strict';
const ZON = [
 ['JHR01','Johor','Pulau Aur dan Pulau Pemanggil',2.45,104.52],
 ['JHR02','Johor','Johor Bahru, Kota Tinggi, Mersing, Kulai',1.49,103.74],
 ['JHR03','Johor','Kluang, Pontian',2.03,103.32],
 ['JHR04','Johor','Batu Pahat, Muar, Segamat, Gemas, Tangkak',1.85,102.93],
 ['KDH01','Kedah','Kota Setar, Kubang Pasu, Pokok Sena',6.12,100.37],
 ['KDH02','Kedah','Kuala Muda, Yan, Pendang',5.65,100.49],
 ['KDH03','Kedah','Padang Terap, Sik',6.0,100.65],
 ['KDH04','Kedah','Baling',5.68,100.92],
 ['KDH05','Kedah','Bandar Baharu, Kulim',5.36,100.56],
 ['KDH06','Kedah','Langkawi',6.35,99.8],
 ['KDH07','Kedah','Puncak Gunung Jerai',5.79,100.43],
 ['KTN01','Kelantan','Kota Bharu, Bachok, Machang, Pasir Mas, Pasir Puteh, Tanah Merah, Tumpat, Kuala Krai',6.12,102.24],
 ['KTN02','Kelantan','Gua Musang, Jeli, Lojing',5.2,101.9],
 ['MLK01','Melaka','Seluruh negeri Melaka',2.19,102.25],
 ['NGS01','Negeri Sembilan','Tampin, Jempol',2.47,102.23],
 ['NGS02','Negeri Sembilan','Jelebu, Kuala Pilah, Rembau',2.73,102.25],
 ['NGS03','Negeri Sembilan','Port Dickson, Seremban',2.72,101.94],
 ['PHG01','Pahang','Pulau Tioman',2.79,104.17],
 ['PHG02','Pahang','Kuantan, Pekan, Muadzam Shah',3.81,103.33],
 ['PHG03','Pahang','Jerantut, Temerloh, Maran, Bera, Chenor, Jengka',3.45,102.42],
 ['PHG04','Pahang','Bentong, Lipis, Raub',3.52,101.91],
 ['PHG05','Pahang','Genting Sempah, Janda Baik, Bukit Tinggi',3.37,101.8],
 ['PHG06','Pahang','Cameron Highlands, Genting Highlands, Bukit Fraser',4.47,101.38],
 ['PHG07','Pahang','Rompin',2.8,103.48],
 ['PLS01','Perlis','Kangar, Padang Besar, Arau',6.44,100.2],
 ['PNG01','Pulau Pinang','Seluruh negeri Pulau Pinang',5.41,100.33],
 ['PRK01','Perak','Tapah, Slim River, Tanjung Malim',3.98,101.26],
 ['PRK02','Perak','Ipoh, Kuala Kangsar, Sg. Siput, Batu Gajah, Kampar',4.6,101.08],
 ['PRK03','Perak','Lenggong, Pengkalan Hulu, Gerik',5.43,101.13],
 ['PRK04','Perak','Temengor, Belum',5.55,101.33],
 ['PRK05','Perak','Teluk Intan, Bagan Datuk, Seri Iskandar, Lumut, Sitiawan, Pangkor',4.1,100.9],
 ['PRK06','Perak','Taiping, Selama, Bagan Serai, Parit Buntar',4.85,100.74],
 ['PRK07','Perak','Bukit Larut',4.86,100.8],
 ['SBH01','Sabah','Sandakan (Timur), Sukau',5.84,118.12],
 ['SBH02','Sabah','Beluran, Telupid, Pinangah, Kuamut, Sandakan (Barat)',5.89,117.55],
 ['SBH03','Sabah','Lahad Datu, Kunak, Semporna, Tawau (Timur)',5.03,118.33],
 ['SBH04','Sabah','Tawau, Balong, Merotai, Kalabakan',4.25,117.89],
 ['SBH05','Sabah','Kudat, Kota Marudu, Pitas, Pulau Banggi',6.89,116.84],
 ['SBH06','Sabah','Gunung Kinabalu',6.08,116.56],
 ['SBH07','Sabah','Kota Kinabalu, Ranau, Kota Belud, Tuaran, Penampang, Papar, Putatan',5.98,116.07],
 ['SBH08','Sabah','Keningau, Tambunan, Nabawan, Pensiangan',5.34,116.16],
 ['SBH09','Sabah','Beaufort, Kuala Penyu, Sipitang, Tenom, Membakut, Weston',5.35,115.75],
 ['SGR01','Selangor','Gombak, Petaling, Sepang, Hulu Langat, Hulu Selangor, Shah Alam',3.07,101.52],
 ['SGR02','Selangor','Kuala Selangor, Sabak Bernam',3.34,101.25],
 ['SGR03','Selangor','Klang, Kuala Langat',3.04,101.45],
 ['SWK01','Sarawak','Limbang, Lawas, Sundar, Trusan',4.75,115.0],
 ['SWK02','Sarawak','Miri, Niah, Bekenu, Sibuti, Marudi',4.4,114.01],
 ['SWK03','Sarawak','Bintulu, Pandan, Belaga, Suai, Tatau, Sebauh',3.17,113.04],
 ['SWK04','Sarawak','Sibu, Mukah, Dalat, Song, Igan, Oya, Balingian, Kanowit, Kapit',2.29,111.83],
 ['SWK05','Sarawak','Sarikei, Matu, Julau, Rajang, Daro, Bintangor, Belawai',2.13,111.52],
 ['SWK06','Sarawak','Sri Aman, Lubok Antu, Roban, Betong, Saratok, Lingga',1.24,111.46],
 ['SWK07','Sarawak','Serian, Simunjan, Samarahan, Sebuyau, Meludam',1.17,110.56],
 ['SWK08','Sarawak','Kuching, Bau, Lundu, Sematan',1.55,110.35],
 ['SWK09','Sarawak','Zon khas (Kampung Patarikan)',4.9,115.4],
 ['TRG01','Terengganu','Kuala Terengganu, Marang, Kuala Nerus',5.33,103.14],
 ['TRG02','Terengganu','Besut, Setiu',5.72,102.62],
 ['TRG03','Terengganu','Hulu Terengganu',5.07,103.01],
 ['TRG04','Terengganu','Dungun, Kemaman',4.53,103.42],
 ['WLY01','Wilayah Persekutuan','Kuala Lumpur, Putrajaya',3.14,101.69],
 ['WLY02','Wilayah Persekutuan','Labuan',5.28,115.24]
];
const KAABAH = [21.422487, 39.826206];
const TZ = 8;
const zon = k => ZON.find(z => z[0] === k) || null;
/* ---------- kiraan astronomi (algoritma PrayTimes, parameter JAKIM) ---------- */
const d2r=d=>d*Math.PI/180, r2d=r=>r*180/Math.PI;
const fix=(a,b)=>{ a=a-b*Math.floor(a/b); return a<0?a+b:a; };
function matahari(jd){
  const D=jd-2451545.0, g=fix(357.529+0.98560028*D,360), q=fix(280.459+0.98564736*D,360);
  const L=fix(q+1.915*Math.sin(d2r(g))+0.020*Math.sin(d2r(2*g)),360), e=23.439-0.00000036*D;
  const RA=fix(r2d(Math.atan2(Math.cos(d2r(e))*Math.sin(d2r(L)),Math.cos(d2r(L))))/15,24);
  return { dek:r2d(Math.asin(Math.sin(d2r(e))*Math.sin(d2r(L)))), eqt:q/15-RA };
}
function kira(tarikh, lat, lng){
  const y=tarikh.getFullYear(), m=tarikh.getMonth()+1, d=tarikh.getDate();
  let Y=y, M=m; if(M<=2){ Y--; M+=12; }
  const A=Math.floor(Y/100), B=2-A+Math.floor(A/4);
  const jd0=Math.floor(365.25*(Y+4716))+Math.floor(30.6001*(M+1))+d+B-1524.5 - lng/360;
  const tengah=t=>{ const s=matahari(jd0+t/24); return fix(12-s.eqt,24); };
  const sudut=(a,t,arah)=>{ const s=matahari(jd0+t/24), z=tengah(t);
    const v=(-Math.sin(d2r(a))-Math.sin(d2r(s.dek))*Math.sin(d2r(lat)))/(Math.cos(d2r(s.dek))*Math.cos(d2r(lat)));
    const T=r2d(Math.acos(Math.max(-1,Math.min(1,v))))/15; return z+(arah<0?-T:T); };
  const asar=(f,t)=>{ const s=matahari(jd0+t/24); return sudut(-r2d(Math.atan(1/(f+Math.tan(d2r(Math.abs(lat-s.dek)))))),t,1); };
  // dua lelaran untuk ketepatan
  let t={ subuh:5, syuruk:6, zohor:12, asar:13, maghrib:18, isyak:18 };
  for(let i=0;i<2;i++){
    const j=k=>t[k]/24;
    t={ subuh:sudut(20,t.subuh,-1), syuruk:sudut(0.833,t.syuruk,-1), zohor:tengah(t.zohor),
        asar:asar(1,t.asar), maghrib:sudut(0.833,t.maghrib,1), isyak:sudut(18,t.isyak,1) };
  }
  const beza=TZ-lng/15, ihti={ subuh:2, syuruk:-2, zohor:2, asar:2, maghrib:2, isyak:2 }, out={};
  for(const k in t){
    let jam=t[k]+beza+ihti[k]/60;
    const min = k==='syuruk' ? Math.floor(jam*60) : Math.ceil(jam*60);
    out[k]=new Date(Date.UTC(y, m-1, d, 0, min - TZ*60, 0));   // masa Malaysia (UTC+8) tanpa bergantung zon waktu peranti
  }
  out.imsak=new Date(out.subuh.getTime()-10*60000);
  return out;
}


/* ---------- kiblat ---------- */
function arahKiblat(lat, lng) {
  const p1 = d2r(lat), p2 = d2r(KAABAH[0]), dl = d2r(KAABAH[1] - lng);
  return fix(r2d(Math.atan2(Math.sin(dl), Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl))), 360);
}
function jarakKm(lat, lng) {
  const R = 6371, a = d2r(lat), b = d2r(KAABAH[0]), dA = b - a, dL = d2r(KAABAH[1] - lng);
  const h = Math.sin(dA / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(dL / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h));
}
function zonTerdekat(lat, lng) {
  let best = null, bd = 1e9; for (const z of ZON) { const d = (z[3] - lat) ** 2 + ((z[4] - lng) * Math.cos(d2r(lat))) ** 2; if (d < bd) { bd = d; best = z; } } return best;
}
const ARAH = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
const arahNama = deg => ARAH[Math.round(fix(deg, 360) / 45) % 8];

window.L.solatKira = { ZON, zon, kira, arahKiblat, jarakKm, zonTerdekat, arahNama };
})();
