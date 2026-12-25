# Lé Fazo mini app

Lé FAZO Bakery & Cafe uchun Telegram bot + Mini App: menyu va buyurtma, tortga so‘rov, stol band qilish, ball, admin panel.

**Egasi dasturchi emas.** U bilan o‘zbekcha, sodda va qadamma-qadam gaplashing.

## Qoidalar
- Matnlar `lib/i18n/uz.ts` va `ru.ts` da, kod ichida emas. `o‘`/`g‘` uchun `‘`, tutuq belgisi `’`. Admin panel (`adm.*`, `set.*`) faqat o‘zbekcha.
- Narx hisobi faqat `lib/pricing.ts` da: savat ham, server ham shuni ishlatadi. Mijoz ko‘rgan summa serverniki bilan mos kelmasa, buyurtma rad etiladi.
- Buyurtma holati faqat `moveOrder` (`lib/orders.ts`) orqali o‘zgaradi: ball qo‘shish va qaytarish shu yerda.
- `lib/menu.json` bazaga faqat birinchi deployda yoziladi, keyin menyuni admin panelda boshqaradi.
- Xabar yuborish: `lib/broadcast.ts`. Bitta jarayon soniyasiga 20 tadan yuboradi, mijoz yuborishdan oldin belgilanadi (ikki marta bormasin). 4 daqiqada tugamasa, ochiq panel (`GET /api/admin/broadcasts`) davom ettiradi.
- Deploydan keyin eski buyurtmalar buzilmasligi uchun `lib/schema.sql` ga faqat `alter table ... if not exists` qo‘shiladi.

## Tekshirish
```
npm run typecheck
TEST_DATABASE_URL=postgres://... npm test   # alohida bo‘sh baza: test uni tozalaydi!
```

## Vercel sozlamalari
`TELEGRAM_BOT_TOKEN`; admin: `ADMIN_TELEGRAM_IDS` yoki bir martalik `t.me/<bot>?start=admin_<kod>` havolasi (kodning sha256 xeshi `ADMIN_CLAIM_HASH` da). Neon va Blob Storage bo‘limidan ulanadi. Sozlama o‘zgarsa, qayta deploy kerak. Build jurnalida `✓ Baza jadvallari tayyor` va `✓ Bot ulandi` chiqishi kerak. Commit muallifi egasining GitHub hisobi bo‘lishi kerak.
