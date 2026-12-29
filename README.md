# UniverX

Universitet hayotini yagona raqamli muhitda birlashtiruvchi mustaqil, ko‘p universitetli ekotizim (O‘zbek lotin interfeysi).

## Asosiy tamoyillar
- HEMIS integratsiyasi majburiy emas.
- Rasmiy baho, GPA, ball yoki rasmiy davomat yuritilmaydi.
- AI chaqiruvlari hozircha o‘chirilgan: **O‘qish** bo‘limidagi AI tugmalari ko‘rinadi va **“Tez orada”** holatida ishlaydi (`src/lib/aiService.ts`).
- Talaba pastki navigatsiyasi: `Asosiy`, `Jadval`, **`O‘qish`**, `Fanlar`, `Boshqa`.
- O‘qituvchi pastki navigatsiyasi: `Asosiy`, `Darslar`, `Topshiriqlar`, `Xabarlar`, `Boshqa`.
- Rasmiy ranglar: Indigo `#6366F1`, Purple `#A855F7`, Navy `#0F172A`, Slate `#64748B`, Success `#22C55E`, Info `#3B82F6`, Warning `#F59E0B`, Error `#EF4444`.

## O‘rnatish va buyruqlar
```bash
npm install
npm run dev        # Ishlab chiqish serveri (port 3000)
npm run typecheck  # TypeScript tekshiruvi (tsc --noEmit)
npm run lint       # TypeScript tekshiruvi
npm test           # Avtomatlashtirilgan birlik testlari (tsx --test tests/*.test.ts)
npm run build      # Production yig‘ish
```

## Muhit o‘zgaruvchilari (`.env.example`)
- `VITE_TEACHER_VERIFY_ENDPOINT` — 6 xonali bir martalik o‘qituvchi kodini serverda tekshiradigan Firebase Cloud Function URL manzili (`functions/src/index.ts`).

Hech qanday maxfiy kalit yoki parol front-end kodida saqlanmaydi.

## Firebase Cloud Functions (O‘qituvchi kodini tasdiqlash)
`functions/src/index.ts` alohida backend sifatida tayyorlangan (AI Studio preview muhitida `firebase-admin` IAM mavjud emas):
1. `cd functions && npm install && npm run build`
2. Firebase loyihasiga joylashtiring: `firebase deploy --only functions:verifyTeacherCode`
3. Olingan HTTPS URL manzilini `VITE_TEACHER_VERIFY_ENDPOINT` ga kiriting.

## Autentifikatsiya holati
- **Google Sign-In**: Faol (`Firebase Auth`, `signInWithPopup`).
- **Email/Parol va Telefon SMS OTP**: Firebase Console’da provider va SMS billing yoqilishi talab etiladi.

## Xavfsizlik qoidalari testlari
`tests/firestore.rules.test.ts` emulator testi sifatida yozilgan. Ishga tushirish uchun Java 17+ va Firebase CLI Emulator kerak:
```bash
npm install -D @firebase/rules-unit-testing
firebase emulators:exec --only firestore "npx tsx --test tests/firestore.rules.test.ts"
```

## Qo‘shimcha hujjatlar
- `docs/ARCHITECTURE.md` — tizim arxitekturasi, RBAC rollar, kolleksiyalar va tashqi talablar.
- `firebase-blueprint.json` — Firestore ma’lumotlar modeli sxemasi.
