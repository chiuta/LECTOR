# Componente terțe

Codul propriu LECTOR este Apache-2.0 (vezi `LICENSE`). Componentele de mai jos își păstrează licențele proprii.

## Vendorizate în depozit (`vendor/`, servite din aceeași origine)

| Componentă | Fișier | Versiune | Licență | SHA-256 |
|---|---|---|---|---|
| [pdf.js](https://github.com/mozilla/pdf.js) (pachet npm `pdfjs-dist`, varianta `legacy`, minificat), © Mozilla Foundation | `vendor/pdfjs@4.10.38/pdf.min.mjs` | 4.10.38 | Apache-2.0 | `44ec6f011027ee77791386b66c14876a5fc29e20bf0433c07c6726fff7212b72` |
| pdf.js (worker) | `vendor/pdfjs@4.10.38/pdf.worker.min.mjs` | 4.10.38 | Apache-2.0 | `bd88805178a26c729db8c0107a5b630cb900ec070f4d8c7529a3e45530afd41d` |
| Textul licenței pdf.js | `vendor/pdfjs@4.10.38/LICENSE` | 4.10.38 | Apache-2.0 | `0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594` |

Fișierele sunt copiate bit-cu-bit din pachetul npm `pdfjs-dist@4.10.38` (antetul de licență `@licstart/@licend` este păstrat neschimbat). Verificare independentă: `npm pack pdfjs-dist@4.10.38`. Aplicația verifică la rulare integritatea (SRI sha384) înainte de a le folosi. Versiunea 4.10.38 a fost păstrată intenționat (aceeași pe care o fixa deja aplicația); la data verificării (2026-12-13) cea mai nouă versiune de pe npm era 6.5.438, tot Apache-2.0. Actualizarea cere reverificarea compatibilității cu browsere vechi (varianta legacy).

## Încărcate la cerere de pe internet (nevendorizate)

- Tesseract.js 5.1.1 (OCR pentru PDF scanat), Apache-2.0, de pe cdn.jsdelivr.net, cu SRI; date de limbă de pe tessdata.projectnaptha.com.
- Piper TTS web (`@mintplex-labs/piper-tts-web` 1.0.5) și modele de voce de pe Hugging Face, doar la cererea utilizatorului. Licențele modelelor de voce: neverificate aici.
- Rezervă pdf.js de pe cdn.jsdelivr.net, folosită doar dacă fișierele din `vendor/` lipsesc.
