/**
 * ==========================================================================
 * مشروع منصة: كود أمان (CodeAman)
 * متحكم التوثيق والأمان (Full Authentication Controller)
 * المصمم المعماري: المهندس معتصم عبد الله محمود الجيلاني
 * التقنية: WhatsApp OTP + Temp Registration + SQL Transactions
 * ==========================================================================
 */

const db = require('../config/db');               // محرك قاعدة بيانات TiDB
const bcrypt = require('bcryptjs');            // مكتبة تشفير كلمات المرور
const jwt = require('jsonwebtoken');           // مكتبة إصدار تذاكر الدخول المشفرة
const { sendWhatsAppMessage } = require('../utils/whatsappUtils'); // محرك إرسال رسائل واتساب

/**
 * -------------------------------------------------------
 * 1. دالة تسجيل الحساب الابتدائي (Preliminary Registration)
 * الوظيفة: حفظ البيانات في جدول "الانتظار" وإرسال كود الواتساب.
 * -------------------------------------------------------
 */
exports.register = async (req, res) => {
    const { full_name, phone_number, password, role } = req.body;

    try {
        // [أ] فحص أمني: هل الرقم مسجل فعلياً وموثق في جدول المستخدمين الرئيسي؟
        const [verifiedUser] = await db.execute(
            'SELECT * FROM users WHERE phone_number = ?', 
            [phone_number]
        );

        if (verifiedUser.length > 0) {
            return res.status(400).json({
                status: 'fail',
                message: "عذراً، هذا الرقم يمتلك حساباً موثقاً مسبقاً في كود أمان."
            });
        }

        // [ب] تشفير كلمة المرور بمعيار عالي (12 جولة تشفير)
        const hashedPassword = await bcrypt.hash(password, 12);

        // [ج] توليد كود التحقق (OTP) من 4 أرقام
        const otpCode = Math.floor(1000 + Math.random() * 9000).toString();
        
        // ضبط تاريخ انتهاء الكود (بعد 10 دقائق من الآن)
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        // [د] حفظ البيانات في جدول الانتظار (temp_registrations)
        // نستخدم ON DUPLICATE KEY UPDATE لتحديث الكود إذا حاول المستخدم التسجيل مرة أخرى بنفس الرقم قبل التوثيق
        await db.execute(
            `INSERT INTO temp_registrations (full_name, phone_number, password_hash, role, otp_code, expires_at) 
             VALUES (?, ?, ?, ?, ?, ?) 
             ON DUPLICATE KEY UPDATE otp_code = ?, expires_at = ?, full_name = ?, password_hash = ?, role = ?`,
            [full_name, phone_number, hashedPassword, role, otpCode, expiresAt, otpCode, expiresAt, full_name, hashedPassword, role]
        );

        // [هـ] صياغة الرسالة الاحترافية بناءً على نوع المستخدم (كما طلب المهندس معتصم)
        let welcomeMessage = "";
        if (role === 'CLIENT') {
            welcomeMessage = `مرحباً بك في *كود أمان (CodeAman)* 🛡️\nشريكنا الموقر، أنت على أعتاب تحويل رؤيتك إلى واقع رقمي محمي.\n\nرمز الأمان الخاص بك: *${otpCode}*\n\nبإشراف تقني من المهندس: معتصم الجيلاني`;
        } else {
            welcomeMessage = `أهلاً بك يا هندسة في *كود أمان (CodeAman)* 🚀\nمبرمجنا المبدع، انضم الآن إلى نخبة صناع الكود.\n\nرمز التحقق الخاص بك: *${otpCode}*\n\nرؤية وتصميم: المهندس معتصم الجيلاني`;
        }

        // [و] إرسال الرسالة فعلياً عبر بوابة Green-API
        await sendWhatsAppMessage(phone_number, welcomeMessage);

        // الرد على تطبيق الأندرويد بالنجاح للانتقال لشاشة الكود
        res.status(201).json({
            status: 'success',
            message: "تم إرسال كود التحقق لهاتفك عبر واتساب بنجاح."
        });

    } catch (error) {
        console.error("🔥 خطأ في محرك التسجيل:", error.message);
        res.status(500).json({ status: 'error', message: "حدث خطأ داخلي أثناء معالجة طلب التسجيل." });
    }
};

/**
 * -------------------------------------------------------
 * 2. دالة التوثيق والنقل (OTP Verification & Data Transfer)
 * الوظيفة: مطابقة الكود ونقل المستخدم للجدول الرسمي (نظام واتساب الحقيقي).
 * -------------------------------------------------------
 */
exports.verifyOTP = async (req, res) => {
    const { phone_number, code } = req.body;

    // الحصول على اتصال مخصص للقيام بعملية النقل المحمية (Transaction)
    const conn = await db.getConnection();

    try {
        // [أ] بدء المعاملة المالية/البرمجية (Transaction)
        await conn.beginTransaction();

        // [ب] البحث عن المستخدم في جدول الانتظار
        const [tempUsers] = await conn.execute(
            'SELECT * FROM temp_registrations WHERE phone_number = ? AND otp_code = ? ORDER BY created_at DESC LIMIT 1',
            [phone_number, code]
        );

        if (tempUsers.length === 0) {
            await conn.rollback(); // التراجع عن أي تغيير
            return res.status(400).json({
                status: 'fail',
                message: "كود التحقق غير صحيح، يرجى التأكد من الكود المرسل لواتسابك."
            });
        }

        const user = tempUsers[0];

        // [ج] فحص صلاحية الكود (هل انتهت الـ 10 دقائق؟)
        if (new Date() > new Date(user.expires_at)) {
            await conn.rollback();
            return res.status(400).json({
                status: 'fail',
                message: "انتهت صلاحية هذا الكود، يرجى طلب كود جديد."
            });
        }

        // [د] النقل الرسمي: إضافة المستخدم لجدول الـ users الرئيسي كعضو موثق
        const [insertResult] = await conn.execute(
            `INSERT INTO users (full_name, phone_number, password_hash, role, is_verified, password_changed_at) 
             VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)`,
            [user.full_name, user.phone_number, user.password_hash, user.role]
        );

        // [هـ] التنظيف: حذف بيانات المستخدم من جدول الانتظار لعدم الحاجة إليها
        await conn.execute('DELETE FROM temp_registrations WHERE phone_number = ?', [phone_number]);

        // [و] اعتماد كافة التغييرات (Commit)
        await conn.commit();

        res.status(200).json({
            status: 'success',
            message: "تم توثيق حسابك بنجاح! مرحباً بك في عائلة كود أمان.",
            user_id: insertResult.insertId
        });

    } catch (error) {
        // في حال حدوث أي خطأ، نلغي كل العمليات ونحمي سلامة البيانات
        await conn.rollback();
        console.error("🔥 خطأ في محرك التوثيق:", error.message);
        res.status(500).json({ status: 'error', message: "فشل النظام في إتمام عملية التوثيق." });
    } finally {
        // تحرير الاتصال ليبقى السيرفر سريعاً
        conn.release();
    }
};

/**
 * -------------------------------------------------------
 * 3. دالة تسجيل الدخول (The Official Login)
 * الوظيفة: التحقق من الهوية وإصدار تذكرة الدخول (JWT Token).
 * -------------------------------------------------------
 */
exports.login = async (req, res) => {
    const { phone_number, password } = req.body;

    try {
        // [أ] البحث عن المستخدم في الجدول الرسمي الموثق فقط
        const [users] = await db.execute(
            'SELECT * FROM users WHERE phone_number = ?', 
            [phone_number]
        );

        if (users.length === 0) {
            return res.status(404).json({
                status: 'fail',
                message: "هذا الرقم غير مسجل في نظامنا أو لم يتم توثيقه بعد."
            });
        }

        const user = users[0];

        // [ب] مطابقة كلمة المرور المشفرة (Bcrypt Compare)
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(400).json({
                status: 'fail',
                message: "رقم الهاتف أو كلمة المرور غير صحيحة."
            });
        }

        // [ج] إصدار توكن الأمان (JWT Token) ليدوم 30 يوماً
        const token = jwt.sign(
            { user_id: user.user_id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '30d' }
        );

        // [د] الرد النهائي مع بيانات المستخدم الأساسية
        res.status(200).json({
            status: 'success',
            message: "تم تسجيل الدخول بنجاح، أهلاً بك مجدداً.",
            token,
            user: {
                id: user.user_id,
                name: user.full_name,
                role: user.role,
                balance: user.available_balance
            }
        });

    } catch (error) {
        console.error("🔥 خطأ في تسجيل الدخول:", error.message);
        res.status(500).json({ status: 'error', message: "حدث خطأ غير متوقع أثناء الدخول." });
    }
};