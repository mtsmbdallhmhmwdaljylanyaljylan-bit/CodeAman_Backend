const jwt = require('jsonwebtoken');
const db = require('../config/db');

exports.protect = async (req, res, next) => {
    try {
        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        if (!token) return res.status(401).json({ message: 'غير مسموح، سجل دخولك.' });

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const [users] = await db.execute('SELECT * FROM users WHERE user_id = ?', [decoded.user_id]);
        
        if (users.length === 0) return res.status(401).json({ message: 'المستخدم غير موجود.' });
        
        req.user = users[0];
        next();
    } catch (error) {
        res.status(401).json({ message: 'توكن غير صالح.' });
    }
};

exports.restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'ليس لديك صلاحية.' });
        }
        next();
    };
};

exports.isVerified = (req, res, next) => {
    if (req.user.is_verified !== 1) {
        return res.status(403).json({ message: 'وثق حسابك عبر واتساب أولاً.' });
    }
    next();
};