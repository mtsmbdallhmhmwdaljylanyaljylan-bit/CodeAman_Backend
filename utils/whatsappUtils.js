/**
 * محرك التواصل عبر واتساب (WhatsApp Communication Engine)
 * المهندس المعماري: معتصم عبد الله محمود الجيلاني
 */

const axios = require('axios');

/**
 * دالة إرسال رسالة نصية عبر واتساب
 * @param {string} phoneNumber - رقم المستلم (بالمفتاح الدولي)
 * @param {string} message - نص الرسالة
 */
exports.sendWhatsAppMessage = async (phoneNumber, message) => {
    try {
        const idInstance = process.env.GREEN_API_ID;
        const apiTokenInstance = process.env.GREEN_API_TOKEN;
        
        // تنظيف رقم الهاتف (إزالة أي علامة + أو مسافات)
        const cleanNumber = phoneNumber.replace(/\D/g, '');
        
        const url = `https://api.green-api.com/waInstance${idInstance}/sendMessage/${apiTokenInstance}`;
        
        const payload = {
            chatId: `${cleanNumber}@c.us`,
            message: message
        };

        const response = await axios.post(url, payload);
        console.log(`✅ تم إرسال رسالة واتساب بنجاح إلى: ${cleanNumber}`);
        return response.data;
    } catch (error) {
        console.error("❌ فشل إرسال رسالة واتساب:", error.message);
        return null;
    }
};