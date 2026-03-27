const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    ssl: {
        rejectUnauthorized: false
    },
    // --- الإضافات الاحترافية لحل مشكلة ECONNRESET ---
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,        // إبقاء الاتصال حياً
    keepAliveInitialDelay: 10000, // تأخير نبض البقاء (10 ثوانٍ)
});

// دالة لفحص الاتصال دورياً ومنع الخمول
async function keepAlive() {
    try {
        const connection = await pool.getConnection();
        await connection.query('SELECT 1');
        connection.release();
    } catch (err) {
        console.error('⚠️ [Database] Connection ping failed, but pool will handle it.');
    }
}
setInterval(keepAlive, 30000); // إرسال "نبضة" كل 30 ثانية للقاعدة

module.exports = pool;