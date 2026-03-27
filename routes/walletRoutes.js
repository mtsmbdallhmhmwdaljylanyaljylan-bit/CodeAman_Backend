const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { protect, restrictTo, isVerified } = require('../middlewares/authMiddleware');

router.get('/my-wallet', protect, walletController.getWalletDetails);
router.post('/deposit', protect, isVerified, walletController.requestDeposit);
router.post('/withdraw', protect, isVerified, walletController.requestWithdraw);
router.patch('/approve-deposit', protect, restrictTo('ADMIN'), walletController.approveDeposit);

module.exports = router; // السطر المنقذ