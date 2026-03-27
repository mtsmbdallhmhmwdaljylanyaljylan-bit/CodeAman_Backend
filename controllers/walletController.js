const db = require('../config/db');

exports.getWalletDetails = async (req, res) => {
    try {
        const [user] = await db.execute('SELECT available_balance, escrow_balance FROM users WHERE user_id = ?', [req.user.user_id]);
        const [history] = await db.execute('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [req.user.user_id]);
        res.status(200).json({ status: 'success', data: { balances: user[0], history } });
    } catch (error) {
        res.status(500).json({ status: 'error', message: "خطأ في جلب بيانات المحفظة." });
    }
};

exports.requestDeposit = async (req, res) => {
    const { amount, note, proof_image_url } = req.body;
    try {
        await db.execute('INSERT INTO transactions (user_id, transaction_type, amount, status, proof_image_url, note) VALUES (?, "DEPOSIT", ?, "PENDING", ?, ?)', [req.user.user_id, amount, proof_image_url, note]);
        res.status(201).json({ status: 'success', message: "تم تسجيل طلب الإيداع." });
    } catch (error) {
        res.status(500).json({ message: "فشل تسجيل العملية." });
    }
};

exports.approveDeposit = async (req, res) => {
    const { transaction_id } = req.body;
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [tx] = await conn.execute('SELECT * FROM transactions WHERE transaction_id = ? AND status = "PENDING" FOR UPDATE', [transaction_id]);
        if (tx.length === 0) throw new Error("العملية غير موجودة.");
        await conn.execute('UPDATE users SET available_balance = available_balance + ? WHERE user_id = ?', [tx[0].amount, tx[0].user_id]);
        await conn.execute('UPDATE transactions SET status = "COMPLETED" WHERE transaction_id = ?', [transaction_id]);
        await conn.commit();
        res.status(200).json({ status: 'success', message: "تم الاعتماد." });
    } catch (error) {
        await conn.rollback();
        res.status(500).json({ message: error.message });
    } finally {
        conn.release();
    }
};

exports.requestWithdraw = async (req, res) => {
    const { amount, note } = req.body;
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [user] = await conn.execute('SELECT available_balance FROM users WHERE user_id = ? FOR UPDATE', [req.user.user_id]);
        if (user[0].available_balance < amount) throw new Error("الرصيد غير كافٍ.");
        await conn.execute('UPDATE users SET available_balance = available_balance - ? WHERE user_id = ?', [amount, req.user.user_id]);
        await conn.execute('INSERT INTO transactions (user_id, transaction_type, amount, status, note) VALUES (?, "WITHDRAW", ?, "PENDING", ?)', [req.user.user_id, amount, note]);
        await conn.commit();
        res.status(200).json({ status: 'success', message: "تم تسجيل طلب السحب." });
    } catch (error) {
        await conn.rollback();
        res.status(500).json({ message: error.message });
    } finally {
        conn.release();
    }
};