const express = require("express");
const {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  sendEmail,
} = require("../controllers/invoiceController.js");

const { protect } = require("../middleware/authMiddleware.js");

const router = express.Router();

router.route("/").post(protect, createInvoice).get(protect, getInvoices);

router
  .route("/:id")
  .get(protect, getInvoiceById)
  .put(protect, updateInvoice)
  .delete(protect, deleteInvoice);

// Email sending route
router.post("/send-email/:id", protect, sendEmail);

module.exports = router;
