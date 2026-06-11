# FoodRate — xizmat sifatini baholash veb-platformasi

Diplom loyihasining ishchi dasturiy ta'minoti. Texnologiyalar: **Node.js + Express + PostgreSQL (Neon)**, frontend — bitta sahifali ilova (build talab qilinmaydi).

## Ishga tushirish

Kompyuterda Node.js 18+ o'rnatilgan bo'lishi kerak.

```bash
# 1. Bog'liqliklarni o'rnatish
npm install

# 2. Neon bazasini tozalash, jadvallar va demo ma'lumotlarni yaratish
#    (DIQQAT: bazadagi barcha eski ma'lumotlar o'chiriladi!)
npm run setup   # ESLATMA: sxema o'zgardi (receipt_qr, verified) — yangilangandan keyin bir marta qayta ishga tushiring

# 3. Serverni ishga tushirish
npm start
```

So'ng brauzerda: **http://localhost:3000** — landing sahifa; platforma **/app** da, alohida kirish sahifasi esa **/app/login** da.

## Tayyor hisoblar (setup'dan keyin)

| Rol            | Email               | Parol    |
|----------------|---------------------|----------|
| Administrator  | admin@foodrate.uz   | admin123 |
| Korxona egasi  | owner@foodrate.uz   | owner123 |
| Foydalanuvchi  | gulshan@foodrate.uz | user123  |

## Imkoniyatlar

- Ro'yxatdan o'tish / kirish (JWT, scrypt parol xeshlash)
- Korxonalarni qidirish, tur bo'yicha filtrlash, saralash
- **5 mezonli baholash**: taom 30%, xizmat 25%, muhit 20%, narx-sifat 15%, gigiyena 10%
- Reyting = vaznli yig'indi (WSM) + **Bayes o'rtachasi** (C = 10) — kam sharhli korxonalar reytingni "shishira" olmaydi
- Mezonlar kesimidagi taqsimot diagrammasi
- **Filiallar**: bitta korxonaning bir nechta filiali (CRUD, sharhda filial tanlash, korxona sahifasida filiallar ro'yxati)
- **Dashboard diagrammalari**: 14 kunlik sharhlar dinamikasi (chiziqli), ballar taqsimoti (ustunli), chek bilan tasdiqlanganlar ulushi (donut) — sof SVG, kutubxonasiz
- Alohida login sahifa (/app/login), rolga mos dashboard: yig'ma yon panel (sidebar), xodimlar bo'limi, profil sozlamalari (ism/parol), korxona logosi (yuklash, avtomatik 256px kvadratga keltiriladi)
- **Chek bilan tasdiqlash**: sharh qoldirishda chekdagi fiskal QR kod suratini yuklash mumkin — brauzer uni o'qiydi (jsQR) va sharh "✓ Chek bilan tasdiqlangan" belgisini oladi. Soxta sharhlarga qarshi himoya.
- Korxona egasi sharhlarga rasmiy javob qaytaradi, yangi korxona qo'shadi
- Administrator umumiy statistikani ko'radi va sharhni moderatsiya qiladi (DELETE /api/reviews/:id)

## Tuzilma

```
foodrate/
├── .env               # DATABASE_URL, JWT_SECRET (maxfiy!)
├── package.json
├── scripts/setup.js   # sxema + seed
├── src/
│   ├── db.js          # pg pool
│   ├── auth.js        # scrypt + JWT (HS256) + middleware
│   └── server.js      # REST API + statik frontend
└── public/index.html  # SPA interfeys
```

## Eslatma

`.env` faylida baza paroli bor — uni hech qayerga (GitHub va h.k.) yuklamang.
Parol chatda ko'ringani uchun, himoya maqsadida Neon panelida parolni
yangilab (`Reset password`), `.env` dagi `DATABASE_URL` ni yangilash tavsiya etiladi.
