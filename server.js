/**
 * ==========================================================================
 * مشروع منصة: كود أمان (CodeAman) - المحرك المركزي (The Master Core)
 * المصمم المعماري ورئيس الفريق: المهندس معتصم عبد الله محمود الجيلاني
 * الإصدار: 1.0.0 (Enterprise Final Build)
 * الوظيفة: إدارة كافة العمليات البرمجية، الأمنية، والمالية للمنظومة.
 * ==========================================================================
 */

// --- [1] استيراد المكتبات الأساسية (Core Dependencies) ---
const express = require('express');    // إطار العمل الأساسي للسيرفر
const cors = require('cors');          // السماح بالاتصال من تطبيق الأندرويد
const helmet = require('helmet');      // درع حماية الهيدرز (Security Headers)
const morgan = require('morgan');      // مراقب حركة الطلبات (Logging)
const rateLimit = require('express-rate-limit'); // نظام منع إغراق السيرفر (DDoS Protection)
require('dotenv').config();            // تحميل المتغيرات السرية من ملف .env

// --- [2] استيراد محرك قاعدة البيانات (Database Engine) ---
const db = require('./config/db');

// --- [3] استيراد روابط الـ API (Application Routes) ---
// ملاحظة: تأكد من وجود ملفات الروابط هذه في مجلد routes
const authRoutes = require('./routes/authRoutes');
const walletRoutes = require('./routes/walletRoutes');
const projectRoutes = require('./routes/projectRoutes');

/**
 * --- [4] نظام الفحص الاستباقي (Pre-Flight Route Validation) ---
 * وظيفة هذا الجزء هي التأكد من أن جميع الملفات المستوردة أعلاه "تعمل" وليست Undefined.
 * هذا الجزء هو الذي سيمنع ظهور خطأ (TypeError: argument handler must be a function).
 */
console.log('-----------------------------------------------');
console.log('🔍 Checking System Integrity...');

if (!authRoutes) console.error('❌ Error: authRoutes is undefined!');
else console.log('✅ Auth System: Loaded');

if (!walletRoutes) console.error('❌ Error: walletRoutes is undefined!');
else console.log('✅ Wallet System: Loaded');

if (!projectRoutes) console.error('❌ Error: projectRoutes is undefined!');
else console.log('✅ Project System: Loaded');

if (!authRoutes || !walletRoutes || !projectRoutes) {
    console.error('🔥 [CRITICAL] One or more routes failed to load. Server stopping...');
    process.exit(1); // إيقاف السيرفر فوراً لأن هناك نقص في الملفات
}
console.log('-----------------------------------------------');

// --- [5] تهيئة تطبيق Express ---
const app = express();

/**
 * --- [6] تفعيل طبقات الحماية والرقابة (Middlewares) ---
 */
app.use(helmet()); // حماية السيرفر من الهجمات الشائعة
app.use(cors());   // السماح بالاتصالات الخارجية

// نظام تحديد عدد الطلبات (لحماية السيرفر من الاختراق)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 دقيقة
    max: 100, // حد أقصى 100 طلب لكل جهاز
    message: "تنبيه أمني: تم رصد طلبات غير طبيعية من جهازك، يرجى المحاولة لاحقاً."
});
app.use('/api/', limiter);

// استقبال البيانات بصيغة JSON مع تحديد سعة أمان (10kb)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// تفعيل مراقب الحركة (Morgan) في التيرمينال للمهندس معتصم
app.use(morgan('dev'));

/**
 * --- [7] فحص الاتصال بقاعدة البيانات (TiDB Health Check) ---
 */
db.getConnection()
    .then(connection => {
        console.log('✅ [TiDB Cloud] Connection established successfully.');
        console.log(`📡 Database: ${process.env.DB_NAME}`);
        connection.release();
    })
    .catch(err => {
        console.error('❌ [Database Error] Connection failed:', err.message);
        // لا نغلق السيرفر هنا، ولكن نكتفي بالتحذير
    });

/**
 * --- [8] تفعيل المسارات الرسمية (API Routes Deployment) ---
 */

// أ- مسار الترحيب الفخم للمتصفح
app.get('/', (req, res) => {
    res.status(200).send(`
        <div style="background-color: #0A0E14; color: white; height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; font-family: sans-serif; text-align: center;">
            <h1 style="color: #00FF9D; font-size: 3rem; margin-bottom: 0;">CodeAman Platform</h1>
            <p style="font-size: 1.2rem; color: #888; margin-top: 10px;">Security & Freelance Redefined</p>
            <div style="margin-top: 20px; border-left: 4px solid #00FF9D; padding: 15px; background: #161B22; border-radius: 5px;">
                <p>Architect: <b>Eng. Moatasem Al-Jailani</b></p>
                <p>Status: <span style="color: #00FF9D;">● System Online</span></p>
            </div>
        </div>
    `);
});

// ب- دمج روابط النظام (API Integration)
app.use('/api/auth', authRoutes);       // روابط تسجيل المستخدمين والتوثيق
app.use('/api/wallet', walletRoutes);   // روابط المحفظة والعمليات المالية
app.use('/api/projects', projectRoutes); // روابط المشاريع والـ Escrow

/**
 * --- [9] معالجة الروابط الخاطئة والأخطاء (Error Handling) ---
 */

// في حال طلب المستخدم رابطاً غير موجود
app.use((req, res) => {
    res.status(404).json({
        status: 'fail',
        message: `الرابط المطلوب [ ${req.originalUrl} ] غير موجود في نظام كود أمان.`
    });
});

// المعالج المركزي للأخطاء التقنية (Global Error Handler)
app.use((err, req, res, next) => {
    console.error(`🔥 [Server Exception]: ${err.message}`);
    res.status(err.statusCode || 500).json({
        status: 'error',
        message: err.message || 'حدث خطأ داخلي في النظام، يتم مراجعته الآن من قبل الإدارة.'
    });
});

/**
 * --- [10] تشغيل المحرك (Ignition) ---
 */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`
    ======================================================
    🚀 CodeAman System is now ACTIVE and Flying!
    🔌 Listening on Port: ${PORT}
    👤 Designed by: Eng. Moatasem Al-Jailani
    ======================================================
    `);
});

module.exports = app;