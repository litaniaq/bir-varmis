const Sozluk = (() => {
  const API = 'https://sozluk.gov.tr/gts?ara=';
  const SERTLESME = { 'ğ': 'k', 'b': 'p', 'c': 'ç', 'd': 't' };
  const UNLULER = 'aeıioöuü';
  const DAR = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' };
  const onbellek = new Map();
  const GECMIS_ANAHTARI = 'birvarmis-sozluk-gecmis';

  const trKucuk = metin => metin.replace(/I/g, 'ı').replace(/İ/g, 'i').toLocaleLowerCase('tr-TR');
  const temizle = kelime => trKucuk(kelime).replace(/[’'‘].*$/, '').replace(/[^a-zçğıöşüâîû]/g, '');
  const sonUnlu = govde => [...govde].reverse().find(h => UNLULER.includes(h)) || 'e';
  const mastar = govde => govde + ('aıou'.includes(sonUnlu(govde)) ? 'mak' : 'mek');

  function adaylar(kelime) {
    const enKisa = Math.max(3, Math.round(kelime.length * 0.6));
    const govdeler = [];
    for (let kes = 1; kes <= 5 && kelime.length - kes >= enKisa; kes++) govdeler.push(kelime.slice(0, -kes));
    const isim = [kelime];
    govdeler.forEach(g => {
      isim.push(g);
      const son = g.at(-1);
      if (SERTLESME[son]) isim.push(g.slice(0, -1) + SERTLESME[son]);
      if (!UNLULER.includes(son) && !UNLULER.includes(g.at(-2))) isim.push(g.slice(0, -1) + DAR[sonUnlu(g.slice(0, -1))] + son);
    });
    const cogul = kelime.slice(2).search(/l[ae]r/);
    if (cogul >= 0) isim.push(kelime.slice(0, cogul + 2));
    const iyelik = kelime.match(/^.{3,}?(?=s[ıiuü]n([ae]|[ıiuü]n?|d[ae]n?)?$)/);
    if (iyelik) isim.push(iyelik[0]);
    const fiilGovdeleri = [kelime, ...govdeler, ...(kelime.length <= 6 && 'dyr'.includes(kelime[2]) ? [kelime.slice(0, 2)] : [])];
    const fiil = fiilGovdeleri
      .filter(g => !UNLULER.includes(g.at(-1)) || g.length === 2)
      .map(g => mastar(g.slice(0, -1) + (SERTLESME[g.at(-1)] || g.at(-1))));
    return [...new Set([...isim, ...fiil])];
  }

  function yoreselBicimler(kelime) {
    const bicimler = [];
    const ekle = (yeni, not) => { if (yeni !== kelime && !bicimler.some(b => b.kelime === yeni)) bicimler.push({ kelime: yeni, not }); };
    if (kelime.startsWith('g')) ekle('k' + kelime.slice(1), 'Anadolu ağzında kelime başındaki k sesi g olur');
    if (kelime.includes('g')) ekle(kelime.replace(/g/g, 'k'), 'Anadolu ağzında k sesi g olarak söylenir');
    if (kelime.includes('nn')) ekle(kelime.replace(/nn/g, 'nl'), 'Ağızda “nl” sesleri “nn” olarak söylenir');
    return bicimler;
  }

  const KALICI_ANAHTAR = 'birvarmis-sozluk-onbellek';
  let kalici = {};
  try { kalici = JSON.parse(localStorage.getItem(KALICI_ANAHTAR)) || {}; } catch { }
  function kaliciYaz(aday, deger) {
    kalici[aday] = deger;
    const anahtarlar = Object.keys(kalici);
    if (anahtarlar.length > 300) delete kalici[anahtarlar[0]];
    try { localStorage.setItem(KALICI_ANAHTAR, JSON.stringify(kalici)); } catch { }
  }

  async function sor(aday) {
    if (aday in kalici) return kalici[aday];
    if (onbellek.has(aday)) return onbellek.get(aday);
    const istek = fetch(API + encodeURIComponent(aday), { signal: AbortSignal.timeout(9000) })
      .then(cevap => {
        if (!cevap.ok) throw new Error('HTTP ' + cevap.status);
        return cevap.json();
      })
      .then(veri => Array.isArray(veri) ? veri.filter(m => trKucuk(m.madde) === aday) : [])
      .then(liste => {
        const sonuc = liste.length ? liste.slice(0, 2) : null;
        kaliciYaz(aday, sonuc);
        return sonuc;
      });
    onbellek.set(aday, istek);
    istek.catch(() => onbellek.delete(aday));
    return istek;
  }

  async function ilkBulunan(liste) {
    for (const aday of liste) {
      const maddeler = await sor(aday);
      if (maddeler) return { aday, maddeler };
    }
    return null;
  }

  const VIKI = 'https://tr.wiktionary.org/w/api.php?format=json&formatversion=2&origin=*&redirects=1&action=query';
  const TURLER = ['Ad', 'Eylem', 'Sıfat', 'Zarf', 'Zamir', 'Ünlem', 'Bağlaç', 'Edat', 'Özel ad'];
  let tdkKapaliZaman = 0;

  async function vikiGetir(adres) {
    const cevap = await fetch(VIKI + adres, { signal: AbortSignal.timeout(9000) });
    if (!cevap.ok) throw new Error('HTTP ' + cevap.status);
    return cevap.json();
  }

  function vikiCozumle(baslik, html) {
    const belge = new DOMParser().parseFromString(html, 'text/html');
    let turkce = false, bolum = '', tur = '';
    const madde = { madde: baslik, lisan: '', anlamlarListe: [], atasozu: [] };
    for (const d of belge.body.children) {
      const etiket = d.tagName;
      if (etiket === 'H2') { if (turkce) break; turkce = d.textContent.trim() === 'Türkçe'; continue; }
      if (!turkce) continue;
      if (/^H[3-5]$/.test(etiket)) { bolum = d.textContent.trim(); if (TURLER.includes(bolum)) tur = bolum; continue; }
      if (bolum === 'Köken' && etiket === 'P' && !madde.lisan) madde.lisan = d.textContent.trim().replace(/\s+/g, ' ');
      if (TURLER.includes(bolum) && etiket === 'OL' && madde.anlamlarListe.length < 5) {
        [...d.children].forEach(li => {
          const kopya = li.cloneNode(true);
          const ornek = kopya.querySelector('dl, dd')?.textContent.trim();
          kopya.querySelectorAll('ul, dl, ol').forEach(x => x.remove());
          const anlam = kopya.textContent.trim().replace(/\s+/g, ' ');
          if (anlam) madde.anlamlarListe.push({ anlam, ozelliklerListe: [{ tam_adi: tur.toLocaleLowerCase('tr-TR') }], orneklerListe: ornek ? [{ ornek }] : [] });
        });
      }
      if ((bolum === 'Deyimler' || bolum === 'Atasözleri') && (etiket === 'P' || etiket === 'UL')) {
        d.textContent.split(/,|\n/).map(x => x.trim()).filter(Boolean).forEach(x => madde.atasozu.push({ madde: x }));
      }
    }
    return madde.anlamlarListe.length ? madde : null;
  }

  async function vikidenAra(liste) {
    const veri = await vikiGetir('&titles=' + encodeURIComponent(liste.slice(0, 40).join('|')));
    const olanlar = new Set((veri.query?.pages || []).filter(p => !p.missing).map(p => p.title));
    for (const aday of liste.filter(a => olanlar.has(a)).slice(0, 3)) {
      const sayfa = await vikiGetir('&prop=extracts&titles=' + encodeURIComponent(aday));
      let madde = vikiCozumle(aday, sayfa.query.pages[0].extract || '');
      const kok = madde?.anlamlarListe[0].anlam.match(/^(?:\S+\s)?([a-zçğıöşüâîû]+) (?:sözcüğünün|kelimesinin) .*(?:çekimi|hâli|biçimi)/);
      if (kok) {
        const asil = await vikiGetir('&prop=extracts&titles=' + encodeURIComponent(kok[1]));
        madde = vikiCozumle(kok[1], asil.query.pages[0]?.extract || '') || madde;
        if (madde.madde === kok[1]) return { aday: kok[1], maddeler: [madde] };
      }
      if (madde) return { aday, maddeler: [madde] };
    }
    return null;
  }

  async function tdkdenAra(kelime) {
    const dogrudan = await sor(kelime);
    if (dogrudan) return { aday: kelime, maddeler: dogrudan };
    const ekli = await ilkBulunan(adaylar(kelime).slice(1, 7));
    if (ekli) return ekli;
    for (const bicim of yoreselBicimler(kelime)) {
      const yoresel = await ilkBulunan(adaylar(bicim.kelime).slice(0, 3));
      if (yoresel) return { yoresel: bicim, ...yoresel };
    }
    return null;
  }

  async function ara(hamKelime) {
    const kelime = temizle(hamKelime);
    if (kelime.length < 2) return { durum: 'gecersiz', aranan: hamKelime };
    if (Date.now() - tdkKapaliZaman > 120000) {
      try {
        const bulunan = await tdkdenAra(kelime);
        return bulunan ? { durum: 'bulundu', kaynak: 'tdk', aranan: kelime, ...bulunan } : { durum: 'yok', aranan: kelime };
      } catch {
        tdkKapaliZaman = Date.now();
      }
    }
    const yoreseller = yoreselBicimler(kelime);
    const liste = [...adaylar(kelime), ...yoreseller.flatMap(b => adaylar(b.kelime).slice(0, 3))];
    const bulunan = await vikidenAra(liste);
    if (!bulunan) return { durum: 'yok', aranan: kelime, kaynak: 'viki' };
    const yoresel = yoreseller.find(b => adaylar(b.kelime).includes(bulunan.aday) && !adaylar(kelime).includes(bulunan.aday));
    return { durum: 'bulundu', kaynak: 'viki', aranan: kelime, yoresel, ...bulunan };
  }

  function gecmisOku() {
    try { return JSON.parse(localStorage.getItem(GECMIS_ANAHTARI)) || []; } catch { return []; }
  }

  function gecmiseEkle(kelime) {
    const liste = [kelime, ...gecmisOku().filter(k => k !== kelime)].slice(0, 8);
    try { localStorage.setItem(GECMIS_ANAHTARI, JSON.stringify(liste)); } catch { }
    return liste;
  }

  function derlemedeSay(kok) {
    const desen = new RegExp('(^|[^a-zçğıöşüâîû])' + kok.replace(/[.*+?^${}()|[\]\\]/g, '') + '[a-zçğıöşüâîû]*', 'g');
    let toplam = 0, masal = 0;
    document.querySelectorAll('article .metin').forEach(metin => {
      const sayi = (trKucuk(metin.textContent).match(desen) || []).length;
      toplam += sayi;
      if (sayi) masal++;
    });
    return { toplam, masal };
  }

  const kacis = metin => String(metin ?? '').replace(/[&<>"]/g, h => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[h]));

  function ciz(hedef, sonuc) {
    if (sonuc.durum === 'yukleniyor') {
      hedef.innerHTML = `<p class="sk-durum"><span class="sk-donen" aria-hidden="true"></span>“${kacis(sonuc.aranan)}” sözlükte aranıyor…</p>`;
      return;
    }
    if (sonuc.durum === 'hata') {
      hedef.innerHTML = `<p class="sk-durum">Sözlüğe şu an ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.</p>
        <p class="sk-alt"><a href="https://sozluk.gov.tr/" target="_blank" rel="noopener">sozluk.gov.tr adresinde ara ↗</a></p>`;
      return;
    }
    if (sonuc.durum === 'gecersiz') {
      hedef.innerHTML = '<p class="sk-durum">Aramak için en az iki harfli bir kelime yaz.</p>';
      return;
    }
    if (sonuc.durum === 'yok') {
      hedef.innerHTML = `<p class="sk-madde">${kacis(sonuc.aranan)}</p>
        <p class="sk-durum">Bu kelime ${sonuc.kaynak === 'viki' ? 'Vikisözlük’te' : 'Güncel Türkçe Sözlük’te'} bulunamadı. Bir özel isim ya da yöresel bir söyleyiş olabilir.</p>`;
      return;
    }
    const madde = sonuc.maddeler[0];
    const anlamlar = madde.anlamlarListe || [];
    const govde = madde.madde.replace(/m[ae]k$/, '');
    const sayim = derlemedeSay(sonuc.yoresel ? sonuc.aranan : trKucuk(govde.length >= 3 ? govde : madde.madde));
    const yol = sonuc.aday !== sonuc.aranan
      ? `<p class="sk-yol"><span>${kacis(sonuc.aranan)}</span> → <strong>${kacis(madde.madde)}</strong>${sonuc.yoresel ? ` · ${kacis(sonuc.yoresel.not)}` : ' · ekler ayıklanarak bulundu'}</p>`
      : '';
    const ozellik = a => (a.ozelliklerListe || []).map(o => o.tam_adi).join(', ');
    hedef.innerHTML = `
      ${yol}
      <p class="sk-madde">${kacis(madde.madde)}${madde.lisan ? `<small>${kacis(madde.lisan)}</small>` : ''}</p>
      <ol class="sk-anlamlar">
        ${anlamlar.slice(0, 3).map(a => `
          <li>${ozellik(a) ? `<em>${kacis(ozellik(a))}</em> ` : ''}${kacis(a.anlam)}
          ${a.orneklerListe?.[0] ? `<q>${kacis(a.orneklerListe[0].ornek)}</q>${a.orneklerListe[0].yazar?.[0] ? `<cite>${kacis(a.orneklerListe[0].yazar[0].tam_adi)}</cite>` : ''}` : ''}</li>`).join('')}
      </ol>
      ${anlamlar.length > 3 ? `<p class="sk-alt">+${anlamlar.length - 3} anlam daha</p>` : ''}
      ${madde.atasozu?.length ? `<p class="sk-alt"><strong>Deyim ve atasözleri:</strong> ${madde.atasozu.slice(0, 4).map(a => kacis(a.madde)).join(' · ')}</p>` : ''}
      ${sayim.toplam ? `<p class="sk-sayim">Bu kelime ekli biçimleriyle birlikte derlemede yaklaşık <strong>${sayim.toplam}</strong> kez, <strong>${sayim.masal}</strong> masalda geçiyor.</p>` : ''}
      <p class="sk-kaynak">${sonuc.kaynak === 'viki'
        ? `Kaynak: <a href="https://tr.wiktionary.org/wiki/${encodeURIComponent(madde.madde)}" target="_blank" rel="noopener">Vikisözlük ↗</a> · TDK sunucusu şu an yanıt vermediği için yedek kaynak kullanıldı.`
        : 'Kaynak: TDK Güncel Türkçe Sözlük (sozluk.gov.tr)'}</p>`;
  }

  async function goster(hedef, kelime, sonra) {
    ciz(hedef, { durum: 'yukleniyor', aranan: temizle(kelime) || kelime });
    let sonuc;
    try {
      sonuc = await ara(kelime);
    } catch {
      sonuc = { durum: 'hata', aranan: kelime };
    }
    if (hedef.dataset.son && hedef.dataset.son !== kelime) return sonuc;
    ciz(hedef, sonuc);
    if (sonuc.durum === 'bulundu' || sonuc.durum === 'yok') {
      const liste = gecmiseEkle(sonuc.aranan);
      if (sonra) sonra(liste, sonuc);
    }
    return sonuc;
  }

  return { ara, goster, ciz, temizle, gecmisOku, adaylar };
})();

(() => {
  const kart = document.querySelector('#sozluk-kart');
  const kartIcerik = document.querySelector('#sk-icerik');
  const kapat = document.querySelector('#sk-kapat');
  const secimDugmesi = document.querySelector('#secim-ara');
  const form = document.querySelector('#sozluk-form');
  const girdi = document.querySelector('#sozluk-girdi');
  const sonucAlani = document.querySelector('#sozluk-sonuc');
  const gecmisAlani = document.querySelector('#gecmis-kelimeler');
  let sonOdak = null;

  function gecmisCiz(liste = Sozluk.gecmisOku()) {
    gecmisAlani.closest('.sozluk-grup').hidden = liste.length === 0;
    gecmisAlani.innerHTML = '';
    liste.forEach(k => gecmisAlani.append(cip(k, () => bolumdeAra(k))));
  }

  function cip(kelime, tikla, sinif = '') {
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'cip ' + sinif;
    d.textContent = kelime;
    d.addEventListener('click', tikla);
    return d;
  }

  function kartAc(kelime) {
    sonOdak = document.activeElement;
    kart.hidden = false;
    kartIcerik.dataset.son = kelime;
    Sozluk.goster(kartIcerik, kelime, gecmisCiz);
    kapat.focus({ preventScroll: true });
  }

  function kartKapat() {
    kart.hidden = true;
    if (sonOdak && document.contains(sonOdak)) sonOdak.focus({ preventScroll: true });
  }

  function bolumdeAra(kelime) {
    girdi.value = kelime;
    sonucAlani.dataset.son = kelime;
    Sozluk.goster(sonucAlani, kelime, gecmisCiz);
  }

  kapat.addEventListener('click', kartKapat);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !kart.hidden) kartKapat(); });

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (girdi.value.trim()) bolumdeAra(girdi.value.trim());
  });

  function seciliKelime() {
    const secim = window.getSelection();
    if (!secim || secim.isCollapsed || !secim.anchorNode) return '';
    const kapsayan = secim.anchorNode.parentElement?.closest('article .metin');
    const metin = secim.toString().trim();
    return kapsayan && /^[^\s]{2,30}$/.test(metin) ? metin : '';
  }

  document.querySelector('#okuma').addEventListener('dblclick', e => {
    if (!e.target.closest('article .metin')) return;
    const kelime = seciliKelime();
    if (kelime) {
      secimDugmesi.hidden = true;
      kartAc(kelime);
    }
  });

  let secimZamanlayici;
  document.addEventListener('selectionchange', () => {
    clearTimeout(secimZamanlayici);
    secimZamanlayici = setTimeout(() => {
      const kelime = seciliKelime();
      if (!kelime) { secimDugmesi.hidden = true; return; }
      const kutu = window.getSelection().getRangeAt(0).getBoundingClientRect();
      secimDugmesi.textContent = `“${Sozluk.temizle(kelime)}” sözlükte ara`;
      secimDugmesi.dataset.kelime = kelime;
      secimDugmesi.style.left = Math.max(12, Math.min(window.innerWidth - 220, kutu.left + window.scrollX)) + 'px';
      secimDugmesi.style.top = (kutu.bottom + window.scrollY + 8) + 'px';
      secimDugmesi.hidden = false;
    }, 250);
  });

  secimDugmesi.addEventListener('mousedown', e => e.preventDefault());
  secimDugmesi.addEventListener('click', () => {
    secimDugmesi.hidden = true;
    kartAc(secimDugmesi.dataset.kelime);
  });

  window.sozlukKartiAc = kartAc;
  window.sozlukBolumdeAra = bolumdeAra;
  window.sozlukCip = cip;
  gecmisCiz();
})();
