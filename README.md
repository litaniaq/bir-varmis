# Bir Varmış · Türk Masalları Derlemesi

Yayımlanmış sekiz Türkçe masalı bir araya getiren okuma sayfası. Vize projesinde hazırlanan site, final projesinde **Python ile metin analizi**, **veri görselleştirme** ve **TDK Sözlük API** entegrasyonuyla genişletildi. Tasarım aynı kaldı: beyaz zemin, bordo başlıklar, turkuaz ayrıntılar ve kilimden esinlenen geometrik motif.

## Açılış

`index.html` dosyasına çift tıklamak yeterli. Kurulum veya sunucu gerekmez. Analiz verisi `<script>` ile yüklendiği için site yerel dosya olarak da açılır. Sözlük ve kaynak bağlantıları için internet gerekir.

## Finalde eklenenler

| Bölüm | Ne yapıyor? | Neden? |
|---|---|---|
| **Bu masalın izi** (okuma alanında) | Seçilen masalın kelime sayısı, kelime çeşitliliği, ağız izi, TF-IDF anahtar kelimeleri, kelime bulutu ve "bunu sevdiysen" önerisi | Analiz sonuçları ayrı bir sayfada kalmasın, okurken masalı tanıtsın |
| **Masalların dili** | Sık kelimeler, kelime bulutu, benzerlik ısı haritası, ağız oranı, masal kalıpları, karakter dağılımı, uzunluklar | Colab'daki grafiklerin sitenin görsel diline uygun, etkileşimli hâlleri |
| **Masal sözlüğü** | TDK Güncel Türkçe Sözlük API'sinden anlam, köken, örnek cümle, deyim; kelimenin derlemede kaç kez geçtiği | Masallardaki eski ve yöresel kelimeleri anlamak |
| **Çift tıkla / seç → anlam** | Masal metninde bir kelimeye çift tıklayınca veya seçince sözlük kartı açılır | Okumayı bölmeden kelimenin anlamına bakmak |

## Klasörler

```
index.html                     Site (HTML + CSS + masal metinleri + okuma betiği)
js/sozluk.js                   TDK Sözlük API entegrasyonu
js/analiz.js                   Analiz sonuçlarını sayfada çizen kod
veri/analiz-verisi.js          Colab notebook'unun ürettiği analiz sonuçları
gorseller/                     Colab'da üretilen kelime bulutları ve ısı haritası
analiz/Masal_Metin_Analizi.ipynb  Google Colab metin analizi notebook'u
analiz/masallar.csv            Notebook'un siteden çıkardığı masal metinleri
analiz/tdk_onbellek.json       Notebook'un TDK sorgu önbelleği
vize/                          Vize raporu (LaTeX, PDF) ve vize ekran görüntüleri
KAYNAKLAR.md                   Masal kaynakları, API ve lisans bilgileri
```

## Metin analizi (Google Colab)

Notebook'u Colab'da açmak için: GitHub'da `analiz/Masal_Metin_Analizi.ipynb` dosyasını açıp adresteki `github.com` kısmını `colab.research.google.com/github` ile değiştirmek ya da Colab'da *Dosya → Not defteri yükle → GitHub* yolunu kullanmak yeterli. İlk hücredeki `GITHUB_RAW` adresi bu deponun `index.html` dosyasını gösterecek şekilde güncellenmelidir; aksi hâlde notebook dosya yükleme penceresi açar.

Notebook adımları:

1. `index.html` içindeki `<article>` etiketlerinden masalları BeautifulSoup ile okuma
2. Türkçeye uygun küçük harf, kelimelere ayırma, NLTK Türkçe durak kelimeleri
3. Kelime sayısı, kelime çeşitliliği (TTR), cümle uzunluğu
4. Kelime sıklığı ve ikili kelime grupları (bigram)
5. WordCloud ile kelime bulutları
6. TF-IDF ile anahtar kelime çıkarımı (F5 kök yaklaşımıyla)
7. Kosinüs benzerliği, karakter dağılımı, masal kalıpları, g/k ağız oranı, anlatı akışı
8. Plotly ile etkileşimli grafikler
9. TDK API ile anahtar kelimelerin sözlükte olup olmadığının kontrolü
10. Sonuçların `site_ciktilari.zip` olarak indirilmesi

ZIP'teki `veri` ve `gorseller` klasörleri deponun ana klasörüne kopyalanınca site güncellenir.

Kullanılan kütüphaneler: pandas, NumPy, NLTK, scikit-learn, BeautifulSoup, WordCloud, Matplotlib, Seaborn, Plotly, requests.

## API: TDK Güncel Türkçe Sözlük

- Adres: `https://sozluk.gov.tr/gts?ara=<kelime>`
- Anahtar veya kayıt gerektirmez, JSON döndürür ve tarayıcıdan çağrılmaya izin verir (CORS).
- Kullanılan alanlar: `madde`, `lisan` (köken), `anlamlarListe` (anlam, örnek cümle, yazar, sözcük türü), `atasozu` (deyim ve atasözleri).
- Ekli kelimeler için sondan ek ayıklama, ünsüz yumuşaması, ünlü düşmesi ve fiil mastarı; yöresel kelimeler için k → g ve nl → nn kuralları denenir.
- Sonuçlar tarayıcıda (`localStorage`) saklanır; aynı kelime için tekrar istek gönderilmez. TDK sunucusu kısa sürede yaklaşık 30 istekten sonra bir süre yanıt vermiyor. Bu yüzden istekler sırayla gönderilir, bir arama en fazla 13 istek yapar ve 9 saniyelik zaman aşımı vardır; sunucu yanıt vermezse site 2 dakika boyunca yedek kaynak olarak **Vikisözlük API**'sini (`https://tr.wiktionary.org/w/api.php`, MediaWiki) kullanır. Vikisözlük'te çekimli biçim sayfası gelirse (*göstermiş*) asıl maddeye (*göstermek*) geçilir.

## Metinler ve kaynaklar

Altı masal Vikikaynak'taki anonim metinlerden, iki masal Ziya Gökalp'in *Altın Işık* kitabının erişime açık e-kitap önizlemesinden alınmıştır. Masal cümleleri yeniden yazılmamış, yalnızca paragraf düzeni HTML'e uyarlanmıştır. Vikikaynak metinleri [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.tr) kapsamındadır. Ayrıntılar `KAYNAKLAR.md` dosyasındadır.

## Bağlantılar

- GitHub deposu: [https://raw.githubusercontent.com/litaniaq/bir-varmis/main/index.html]
- Video sunumu: [https://youtu.be/6B6669ecf70?si=p3GRhD6hqLt8GSkM]
