/**
 * متحكم المشاريع ونظام الضمان - كود أمان
 * المصمم المعماري: المهندس معتصم عبد الله محمود الجيلاني
 */

const db = require('../config/db');
/**
 * تابع - متحكم المشاريع (Project Controller - Marketplace)
 * المصمم: م. معتصم الجيلاني
 */

// 1. نشر مشروع جديد (للملاك/العملاء فقط)
exports.createProject = async (req, res) => {
    const { title, description, min_budget, max_budget } = req.body;
    const client_id = req.user.user_id;

    try {
        const [result] = await db.execute(
            `INSERT INTO projects (client_id, title, description, min_budget, max_budget, status) 
             VALUES (?, ?, ?, ?, ?, 'OPEN')`,
            [client_id, title, description, min_budget, max_budget]
        );

        res.status(201).json({
            status: 'success',
            message: "تم نشر مشروعك بنجاح في سوق كود أمان، بانتظار عروض المبرمجين.",
            project_id: result.insertId
        });
    } catch (error) {
        res.status(500).json({ status: 'error', message: "فشل نشر المشروع." });
    }
};

// 2. جلب كافة المشاريع المفتوحة (للمبرمجين لتصفح السوق)
exports.getAllProjects = async (req, res) => {
    try {
        const [projects] = await db.execute(
            `SELECT p.*, u.full_name as client_name 
             FROM projects p 
             JOIN users u ON p.client_id = u.user_id 
             WHERE p.status = 'OPEN' 
             ORDER BY p.created_at DESC`
        );

        res.status(200).json({ status: 'success', results: projects.length, data: projects });
    } catch (error) {
        res.status(500).json({ status: 'error', message: "خطأ في جلب المشاريع." });
    }
};

// 3. تقديم عرض على مشروع (للمبرمجين فقط)
exports.submitProposal = async (req, res) => {
    const { project_id, bid_amount, delivery_days, proposal_text } = req.body;
    const dev_id = req.user.user_id;

    try {
        // فحص هل المبرمج قدم عرضاً مسبقاً؟ (منع التكرار)
        const [existing] = await db.execute(
            'SELECT * FROM proposals WHERE project_id = ? AND dev_id = ?',
            [project_id, dev_id]
        );

        if (existing.length > 0) {
            return res.status(400).json({ message: "لقد قمت بالتقدم لهذا المشروع مسبقاً." });
        }

        await db.execute(
            `INSERT INTO proposals (project_id, dev_id, bid_amount, delivery_days, proposal_text) 
             VALUES (?, ?, ?, ?, ?)`,
            [project_id, dev_id, bid_amount, delivery_days, proposal_text]
        );

        res.status(201).json({ status: 'success', message: "تم تقديم عرضك بنجاح، بالتوفيق!" });
    } catch (error) {
        res.status(500).json({ status: 'error', message: "فشل تقديم العرض." });
    }
};
// إرسال رسالة في شات المشروع (مع فلترة أمنية)
exports.sendMessage = async (req, res) => {
    const { project_id, message_content } = req.body;
    const sender_id = req.user.user_id;
    const is_filtered = req.body.is_filtered || 0; // القيمة تأتي من middleware security

    try {
        await db.execute(
            `INSERT INTO messages (project_id, sender_id, message_content, is_filtered) 
             VALUES (?, ?, ?, ?)`,
            [project_id, sender_id, message_content, is_filtered]
        );

        res.status(201).json({ status: 'success', message: "تم إرسال الرسالة." });
    } catch (error) {
        res.status(500).json({ message: "فشل إرسال الرسالة." });
    }
};

exports.hireDeveloper = async (req, res) => {
    const { project_id, developer_id, amount } = req.body;
    const client_id = req.user.user_id;

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // فحص الرصيد
        const [client] = await conn.execute('SELECT available_balance FROM users WHERE user_id = ? FOR UPDATE', [client_id]);
        if (client[0].available_balance < amount) {
            await conn.rollback();
            return res.status(400).json({ status: 'fail', message: "رصيدك المتاح غير كافٍ." });
        }

        // تجميد المال
        await conn.execute(
            'UPDATE users SET available_balance = available_balance - ?, escrow_balance = escrow_balance + ? WHERE user_id = ?',
            [amount, amount, client_id]
        );

        // تحديث المشروع
        await conn.execute(
            'UPDATE projects SET status = "IN_PROGRESS", selected_developer_id = ? WHERE project_id = ? AND client_id = ?',
            [developer_id, project_id, client_id]
        );

        await conn.commit();
        res.status(200).json({ status: 'success', message: "تم التوظيف وحجز المبلغ بنجاح." });
    } catch (error) {
        await conn.rollback();
        res.status(500).json({ status: 'error', message: "خطأ في عملية الضمان المالي." });
    } finally {
        conn.release();
    }
};