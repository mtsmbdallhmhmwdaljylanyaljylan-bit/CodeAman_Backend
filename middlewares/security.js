/**
 * ميدل وير (Middleware) الأمن والفلترة
 * المهندس: معتصم الجيلاني
 * الوظيفة: فحص أي نص يدخل للسيرفر وطمسه إذا احتوى على بيانات تواصل
 */

const filterContactInfo = (req, res, next) => {
    // إذا كان الطلب يحتوي على "رسالة" (Message) في جسم الطلب (Body)
    if (req.body && req.body.message_content) {
        let text = req.body.message_content;

        // تعبير نمطي (Regex) لاكتشاف:
        // 1. أرقام الهواتف (بين 7 إلى 14 رقم)
        // 2. رسائل البريد الإلكتروني (Emails)
        const phonePattern = /(\+?\d{1,4}[\s-]?)?(\(?\d{3}\)?[\s-]?[\d\s-]{7,11})/g;
        const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

        // استبدال البيانات المكتشفة بنص تحذيري
        const warning = "[تم حجب بيانات التواصل حفاظاً على أمانك المالي]";
        
        let originalText = text;
        text = text.replace(phonePattern, warning);
        text = text.replace(emailPattern, warning);

        // إذا تم التغيير، نضع علامة (Flag) بأن الرسالة تم فلترتها
        if (text !== originalText) {
            req.body.is_filtered = 1;
        } else {
            req.body.is_filtered = 0;
        }

        // تحديث نص الرسالة بعد الفلترة
        req.body.message_content = text;
    }
    
    // الانتقال للوظيفة التالية في السيرفر
    next();
};

module.exports = { filterContactInfo };