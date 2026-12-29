(() => {
  const veri = window.MASAL_ANALIZI;
  const bolum = document.querySelector('#analiz');
  if (!veri) {
    bolum.querySelector('.analiz-govde').hidden = true;
    bolum.querySelector('#analiz-yok').hidden = false;
    return;
  }

  const masallar = veri.masallar;
  const sayi = n => n.toLocaleString('tr-TR');
  const yuzde = (n, basamak = 0) => '%' + (n * 100).toLocaleString('tr-TR', { maximumFractionDigits: basamak });
  const iki = n => String(n).padStart(2, '0');
  const el = (etiket, sinif, metin) => {
    const d = document.createElement(etiket);
    if (sinif) d.className = sinif;
    if (metin !== undefined) d.textContent = metin;
    return d;
  };
  const masalaGit = no => document.querySelectorAll('.masal-listesi button')[no - 1].click();

  document.querySelector('#giris-sayilar').innerHTML =
    `<span><strong>${veri.genel.masal}</strong> masal</span><span><strong>${sayi(veri.genel.kelime)}</strong> kelime</span><span><strong>${sayi(veri.genel.benzersiz)}</strong> farklı kelime</span>`;

  const enUzun = masallar.reduce((a, b) => (b.kelime > a.kelime ? b : a));
  const enKisa = masallar.reduce((a, b) => (b.kelime < a.kelime ? b : a));
  const ortakKalip = veri.kaliplar.filter(k => k.masallar.length >= 2).length;
  document.querySelector('#sayilar').innerHTML = [
    [sayi(veri.genel.kelime), 'toplam kelime', `${sayi(veri.genel.benzersiz)} farklı kelime`],
    [veri.genel.cumle_ort.toLocaleString('tr-TR'), 'kelimelik ortalama cümle', 'kısa, konuşur gibi bir anlatım'],
    [sayi(enUzun.kelime), 'kelime: en uzun masal', `${enUzun.baslik} · en kısası ${enKisa.baslik} (${sayi(enKisa.kelime)})`],
    [ortakKalip, 'ortak masal kalıbı', 'en az iki masalda geçen tekerleme'],
  ].map(([buyuk, alt, not]) => `<div class="sayi-kart"><strong>${buyuk}</strong><span>${alt}</span><small>${not}</small></div>`).join('');

  const cubukAlani = document.querySelector('#sik-kelimeler');
  const cubukSecim = document.querySelector('#sik-secim');
  masallar.forEach(m => cubukSecim.append(new Option(m.baslik, m.no)));
  function cubukCiz() {
    const secim = Number(cubukSecim.value);
    const liste = secim ? masallar[secim - 1].en_sik : veri.genel.en_cok;
    const enBuyuk = liste[0].sayi;
    cubukAlani.innerHTML = '';
    liste.forEach(({ kelime, sayi: n }) => {
      const satir = el('li', 'cubuk');
      const dugme = el('button', 'cubuk-etiket', kelime);
      dugme.type = 'button';
      dugme.title = `“${kelime}” sözlükte ara`;
      dugme.addEventListener('click', () => window.sozlukKartiAc(kelime));
      const iz = el('span', 'cubuk-iz');
      const dolgu = el('span', 'cubuk-dolgu');
      dolgu.style.width = (n / enBuyuk * 100) + '%';
      iz.append(dolgu);
      satir.append(dugme, iz, el('span', 'cubuk-sayi', n));
      cubukAlani.append(satir);
    });
  }
  cubukSecim.addEventListener('change', cubukCiz);
  cubukCiz();

  const harita = document.querySelector('#benzerlik-haritasi');
  const haritaNot = document.querySelector('#benzerlik-not');
  const enYuksek = Math.max(...veri.benzerlik.flatMap((s, i) => s.filter((_, j) => j !== i)));
  harita.style.setProperty('--sutun', masallar.length);
  harita.append(el('span', 'hk-bos'));
  masallar.forEach(m => {
    const b = el('span', 'hk-baslik', iki(m.no));
    b.title = m.baslik;
    harita.append(b);
  });
  function ciftAnlat(i, j) {
    const a = masallar[i], b = masallar[j];
    const ortak = a.en_sik.map(x => x.kelime).filter(k => b.en_sik.some(y => y.kelime === k));
    haritaNot.innerHTML = `<strong>${a.baslik}</strong> ↔ <strong>${b.baslik}</strong>: ${yuzde(veri.benzerlik[i][j], 1)} kelime benzerliği.
      ${ortak.length ? `Ortak sık kelimeler: <em>${ortak.join(', ')}</em>.` : 'En sık kelimelerinde ortak kelime yok.'}`;
    harita.querySelectorAll('.hk-hucre').forEach(h => h.classList.toggle('secili', (h.dataset.i == i && h.dataset.j == j) || (h.dataset.i == j && h.dataset.j == i)));
  }
  masallar.forEach((m, i) => {
    const b = el('span', 'hk-baslik hk-satir', iki(m.no));
    b.title = m.baslik;
    harita.append(b);
    masallar.forEach((_, j) => {
      if (i === j) { harita.append(el('span', 'hk-hucre hk-kosegen')); return; }
      const deger = veri.benzerlik[i][j];
      const h = el('button', 'hk-hucre');
      h.type = 'button';
      h.dataset.i = i; h.dataset.j = j;
      h.style.setProperty('--guc', (deger / enYuksek).toFixed(3));
      h.setAttribute('aria-label', `${masallar[i].baslik} ile ${masallar[j].baslik}: ${yuzde(deger, 1)}`);
      h.textContent = Math.round(deger * 100);
      h.addEventListener('mouseenter', () => ciftAnlat(i, j));
      h.addEventListener('focus', () => ciftAnlat(i, j));
      h.addEventListener('click', () => ciftAnlat(i, j));
      harita.append(h);
    });
  });
  const enBenzerCift = veri.benzerlik.flatMap((s, i) => s.map((d, j) => [d, i, j])).filter(([, i, j]) => i < j).sort((a, b) => b[0] - a[0])[0];
  ciftAnlat(enBenzerCift[1], enBenzerCift[2]);
  document.querySelector('#benzerlik-lejant').innerHTML = masallar.map(m => `<span><b>${iki(m.no)}</b> ${m.baslik}</span>`).join('');

  const agiz = document.querySelector('#agiz-cubuklari');
  [...masallar].sort((a, b) => b.gk - a.gk).forEach(m => {
    const satir = el('li', 'cubuk' + (m.gk > 0.6 ? ' guclu' : ''));
    const dugme = el('button', 'cubuk-etiket', m.baslik);
    dugme.type = 'button';
    dugme.addEventListener('click', () => masalaGit(m.no));
    const iz = el('span', 'cubuk-iz cizgili');
    const dolgu = el('span', 'cubuk-dolgu');
    dolgu.style.width = (m.gk * 100) + '%';
    iz.append(dolgu);
    satir.append(dugme, iz, el('span', 'cubuk-sayi', m.gk.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
    agiz.append(satir);
  });

  const tablo = document.querySelector('#karakter-tablosu');
  const enCokKarakter = Math.max(...veri.karakter.sayilar.flat());
  tablo.innerHTML = `<thead><tr><th scope="col"><span class="gizli">Masal</span></th>${veri.karakter.figurler.map(f => `<th scope="col"><span>${f}</span></th>`).join('')}</tr></thead>
    <tbody>${masallar.map((m, i) => `<tr><th scope="row">${m.baslik}</th>${veri.karakter.sayilar[i].map((n, j) =>
      `<td title="${m.baslik} · ${veri.karakter.figurler[j]}: ${n}">${n ? `<span class="nokta" style="--boy:${(Math.sqrt(n / enCokKarakter) * 100).toFixed(1)}%"></span><span class="gizli">${n}</span>` : '<span class="gizli">0</span>'}</td>`).join('')}</tr>`).join('')}</tbody>`;

  const kaliplar = document.querySelector('#kalip-listesi');
  kaliplar.innerHTML = [...veri.kaliplar].sort((a, b) => b.masallar.length - a.masallar.length).map(k => `
    <li><span class="kalip-ad">${k.kalip}</span>
      <span class="kalip-izler" aria-label="${k.masallar.length} masalda: ${k.masallar.map(n => masallar[n - 1].baslik).join(', ') || 'yok'}">
        ${masallar.map(m => `<i class="${k.masallar.includes(m.no) ? 'var' : ''}" title="${m.baslik}"></i>`).join('')}
      </span><span class="kalip-sayi">${k.masallar.length}</span></li>`).join('');

  const uzunluk = document.querySelector('#uzunluk-cubuklari');
  const enUzunKelime = enUzun.kelime;
  [...masallar].sort((a, b) => b.kelime - a.kelime).forEach(m => {
    const satir = el('li', 'cubuk');
    const dugme = el('button', 'cubuk-etiket', m.baslik);
    dugme.type = 'button';
    dugme.addEventListener('click', () => masalaGit(m.no));
    const iz = el('span', 'cubuk-iz');
    const dolgu = el('span', 'cubuk-dolgu bordo');
    dolgu.style.width = (m.kelime / enUzunKelime * 100) + '%';
    iz.append(dolgu);
    satir.append(dugme, iz, el('span', 'cubuk-sayi', sayi(m.kelime)));
    uzunluk.append(satir);
  });

  const iz = document.querySelector('#iz');
  const izAnahtar = document.querySelector('#iz-anahtar');
  const izOneri = document.querySelector('#iz-oneri');
  function izGuncelle(sira) {
    const m = masallar[sira];
    if (!m) { iz.hidden = true; return; }
    iz.hidden = false;
    document.querySelector('#iz-kelime').textContent = sayi(m.kelime);
    document.querySelector('#iz-benzersiz').textContent = sayi(m.benzersiz);
    document.querySelector('#iz-cesitlilik').textContent = yuzde(m.cesitlilik);
    document.querySelector('#iz-agiz').textContent = m.gk > 0.6 ? 'Güçlü' : m.gk > 0.4 ? 'Hafif' : 'Yok';
    document.querySelector('#iz-agiz').closest('div').title = `g/(g+k) oranı: ${m.gk.toLocaleString('tr-TR')}`;
    izAnahtar.innerHTML = '';
    m.anahtar.forEach(k => izAnahtar.append(window.sozlukCip(k, () => window.sozlukKartiAc(k))));
    const bulut = document.querySelector('#iz-bulut');
    bulut.src = `gorseller/kelime-bulutu-${m.no}.png`;
    bulut.alt = `${m.baslik} masalının kelime bulutu. Öne çıkan kelimeler: ${m.anahtar.slice(0, 5).join(', ')}`;
    const benzer = masallar[m.benzer.no - 1];
    izOneri.textContent = benzer.baslik;
    izOneri.onclick = () => masalaGit(benzer.no);
    document.querySelector('#iz-oneri-oran').textContent = `${yuzde(m.benzer.oran)} kelime benzerliği`;
  }
  document.addEventListener('masal-acildi', e => izGuncelle(e.detail));
  izGuncelle(Number(document.querySelector('.masal-listesi button[aria-pressed="true"]')?.getAttribute('aria-controls')?.split('-')[1] || 1) - 1);

  const yoresel = document.querySelector('#yoresel-kelimeler');
  const gorulen = new Set();
  veri.yoresel.forEach(y => {
    if (gorulen.has(y.kelime)) return;
    gorulen.add(y.kelime);
    const d = window.sozlukCip(y.kelime, () => window.sozlukBolumdeAra(y.kelime), 'yoresel');
    d.title = y.masal;
    yoresel.append(d);
  });

  const oneriler = document.querySelector('#oneri-kelimeler');
  const secilenler = new Set();
  const sozlukte = veri.sozlukte || [];
  masallar.forEach(m => sozlukte.filter(s => s.masal === m.baslik && !masallar.some(x => x.anahtar[0] === s.kelime))
    .slice(0, 2).forEach(s => secilenler.add(s.madde)));
  if (!secilenler.size) masallar.forEach(m => m.anahtar.slice(1, 3).forEach(k => secilenler.add(k)));
  [...secilenler].slice(0, 14).forEach(k => oneriler.append(window.sozlukCip(k, () => window.sozlukBolumdeAra(k))));

  document.querySelector('#analiz-tarih').textContent = new Date(veri.olusturma).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
})();
