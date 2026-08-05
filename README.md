# مستخرج المستندات الذكي 📄➡️📝

تطبيق ويب احترافي لاستخراج البيانات من المستندات وتحويلها إلى Markdown باستخدام [Unstructured API](https://unstructured.io).

## المميزات

- ✅ رفع ملفات مباشرة أو إدخال رابط URL
- ✅ دعم أكثر من 60 صيغة ملف (PDF, DOCX, PPTX, HTML, صور، وغيرها)
- ✅ تحويل تلقائي إلى Markdown منظم
- ✅ خيارات متقدمة للتحليل والتقسيم
- ✅ حفظ سجل العمليات السابقة
- ✅ تنزيل أو نسخ النتائج بسهولة
- ✅ واجهة عربية احترافية

## النشر على Vercel

### 1. إنشاء قاعدة بيانات PostgreSQL

يمكنك استخدام أحد الخيارات التالية:

#### خيار أ: Vercel Postgres (موصى به)
1. اذهب إلى [Vercel Dashboard](https://vercel.com/dashboard)
2. اختر مشروعك > Storage > Create Database > Postgres
3. سيتم إضافة `DATABASE_URL` تلقائياً

#### خيار ب: Neon (مجاني)
1. أنشئ حساب على [neon.tech](https://neon.tech)
2. أنشئ مشروع جديد
3. انسخ رابط الاتصال (Connection string)

#### خيار ج: Supabase (مجاني)
1. أنشئ حساب على [supabase.com](https://supabase.com)
2. أنشئ مشروع جديد
3. اذهب إلى Settings > Database > Connection string

### 2. الحصول على مفتاح Unstructured API

1. اذهب إلى [platform.unstructured.io](https://platform.unstructured.io)
2. أنشئ حساب مجاني (15,000 صفحة/شهر مجاناً)
3. انسخ مفتاح الـ API

### 3. النشر على Vercel

#### عبر GitHub:
1. ارفع المشروع إلى GitHub
2. اذهب إلى [vercel.com/new](https://vercel.com/new)
3. اختر المستودع واضغط Deploy

#### عبر Vercel CLI:
```bash
npm i -g vercel
vercel
```

### 4. إعداد متغيرات البيئة

في لوحة تحكم Vercel، اذهب إلى Settings > Environment Variables وأضف:

| المتغير | الوصف | مطلوب |
|---------|-------|-------|
| `DATABASE_URL` | رابط اتصال PostgreSQL | ✅ نعم |
| `UNSTRUCTURED_API_KEY` | مفتاح Unstructured API | ❌ اختياري* |

> *يمكن للمستخدمين إدخال مفتاح API الخاص بهم من الواجهة

### 5. إنشاء جداول قاعدة البيانات

بعد النشر، شغّل الأمر التالي محلياً:

```bash
# تأكد من ضبط DATABASE_URL في ملف .env.local
npx drizzle-kit push
```

أو نفّذ SQL التالي مباشرة في قاعدة البيانات:

```sql
CREATE TABLE IF NOT EXISTS extractions (
  id SERIAL PRIMARY KEY,
  source_type TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'processing',
  strategy TEXT NOT NULL DEFAULT 'auto',
  chunking_strategy TEXT,
  markdown TEXT,
  element_count INTEGER,
  page_count INTEGER,
  file_size_bytes INTEGER,
  error_message TEXT,
  raw_elements JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

## التطوير المحلي

```bash
# تثبيت التبعيات
npm install

# إعداد متغيرات البيئة
cp .env.example .env.local
# عدّل .env.local وأضف DATABASE_URL

# إنشاء جداول قاعدة البيانات
npx drizzle-kit push

# تشغيل الخادم
npm run dev
```

## متغيرات البيئة

أنشئ ملف `.env.local`:

```env
DATABASE_URL=postgresql://user:password@host:5432/database
UNSTRUCTURED_API_KEY=your-api-key-here
```

## التقنيات المستخدمة

- [Next.js 16](https://nextjs.org/) - إطار عمل React
- [Drizzle ORM](https://orm.drizzle.team/) - إدارة قاعدة البيانات
- [PostgreSQL](https://www.postgresql.org/) - قاعدة البيانات
- [Tailwind CSS](https://tailwindcss.com/) - التصميم
- [Unstructured API](https://unstructured.io/) - استخراج البيانات

## الترخيص

MIT License
