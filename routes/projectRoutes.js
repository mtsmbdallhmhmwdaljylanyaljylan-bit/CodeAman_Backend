/**
 * روابط سوق العمل (Marketplace Routes)
 */
const express = require('express');
const router = express.Router();
const projectController = require('../controllers/projectController');
const { protect, restrictTo, isVerified } = require('../middlewares/authMiddleware');
const { filterContactInfo } = require('../middlewares/security');

// إرسال رسالة شات (محمية ومفلترة)
router.post('/send-message', protect, filterContactInfo, projectController.sendMessage);

// للمبرمجين: تصفح كل المشاريع المفتوحة
router.get('/market', protect, projectController.getAllProjects);

// للعملاء: نشر مشروع جديد
router.post('/create', protect, isVerified, restrictTo('CLIENT'), projectController.createProject);

// للمبرمجين: تقديم عرض (Proposal)
router.post('/submit-proposal', protect, isVerified, restrictTo('DEVELOPER'), projectController.submitProposal);

// للعملاء: توظيف مبرمج (التي برمجناها سابقاً للـ Escrow)
router.post('/hire', protect, isVerified, restrictTo('CLIENT'), projectController.hireDeveloper);

module.exports = router;