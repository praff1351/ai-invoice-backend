const { sendInvoiceEmail } = require("../services/emailService.js");
const Invoice = require("../models/Invoice");

exports.createInvoice = async (req, res) => {
  try {
    const user = req.user;
    const {
      invoiceNumber,
      invoiceDate,
      dueDate,
      billFrom,
      billTo,
      items,
      notes,
      paymentTerms,
    } = req.body;

    let subTotal = 0;
    let taxTotal = 0;
    items.forEach((item) => {
      subTotal += item.unitPrice * item.quantity;
      taxTotal += (subTotal * item.taxPercent || 0) / 100;
    });

    const total = subTotal + taxTotal;

    const invoice = new Invoice({
      user,
      invoiceNumber,
      dueDate,
      billFrom,
      billTo,
      items,
      notes,
      paymentTerms,
      subTotal,
      taxTotal,
      total,
    });

    await invoice.save();
    res.status(201).json(invoice);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error creating the invoice", error: error.message });
  }
};

exports.getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({ user: req.user.id }).populate(
      "user",
      "name email"
    );
    res.json(invoices);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching the invoices", error: error.message });
  }
};

exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate(
      "user",
      "name email"
    );
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });

    if (invoice.user._id.toString() !== req.user.id) {
      return res.staus(401).json({ message: "Not Authorized" });
    }
    res.json(invoice);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching the invoice ",
      error: error.message,
    });
  }
};

exports.updateInvoice = async (req, res) => {
  try {
    const {
      invoiceNumber,
      invoiceDate,
      dueDate,
      billFrom,
      billTo,
      items,
      notes,
      paymentTerms,
      status,
    } = req.body;

    //we will have to recalculate the total

    let subTotal = 0;
    let taxTotal = 0;

    if (items && items.length > 0) {
      items.forEach((item) => {
        subTotal += item.unitPrice * item.quantity;
        taxTotal += (subTotal * item.taxPercent || 0) / 100;
      });
    }
    const total = subTotal + taxTotal;

    const updatedInvoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      {
        invoiceNumber,
        invoiceDate,
        dueDate,
        billFrom,
        billTo,
        items,
        notes,
        paymentTerms,
        status,
        subTotal,
        taxTotal,
        total,
      },
      { new: true }
    );
    if (!updatedInvoice)
      return res.status(404).json({ message: "Invoice not found" });
    res.json(updatedInvoice);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error updating the invoice", error: error.message });
  }
};

exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    res.json({ message: "Invoice deleted successfully" });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error deleting the invoice", error: error.message });
  }
};

exports.sendEmail = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Fetch invoice
    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    // 2. Ensure client email exists
    if (!invoice.billTo?.email) {
      return res
        .status(400)
        .json({ message: "Client email not found in invoice" });
    }

    // 3. Prepare email subject
    const subject = `Invoice #${invoice.invoiceNumber} - Total: ₹${invoice.total}`;

    // 4. Build HTML email
    const html = `
      <h2>Invoice #${invoice.invoiceNumber}</h2>
      <p><strong>Date:</strong> ${invoice.invoiceDate.toDateString()}</p>
      <p><strong>Due Date:</strong> ${
        invoice.dueDate?.toDateString() || "N/A"
      }</p>

      <h3>Bill To:</h3>
      <p>
        ${invoice.billTo.clientName}<br>
        ${invoice.billTo.email}<br>
        ${invoice.billTo.address || ""}
      </p>

      <h3>Items:</h3>
      <table border="1" cellpadding="5" cellspacing="0">
        <tr>
          <th>Name</th>
          <th>Qty</th>
          <th>Price</th>
          <th>Total</th>
        </tr>
        ${invoice.items
          .map(
            (item) =>
              `<tr>
                <td>${item.name}</td>
                <td>${item.quantity}</td>
                <td>${item.unitPrice}</td>
                <td>${item.total}</td>
              </tr>`
          )
          .join("")}
      </table>

      <h3>Summary:</h3>
      <p><strong>Subtotal:</strong> ₹${invoice.subTotal}</p>
      <p><strong>Tax:</strong> ₹${invoice.taxTotal}</p>
      <p><strong>Total:</strong> <strong>₹${invoice.total}</strong></p>

      <p>${invoice.notes || ""}</p>

      <br>
      <p>Thank you!</p>
    `;

    // 5. Send email via service
    await sendInvoiceEmail(invoice.billTo.email, subject, html);

    res.status(200).json({
      message: "Invoice email sent successfully",
      invoiceId: invoice._id,
      sentTo: invoice.billTo.email,
    });
  } catch (error) {
    console.error("Email sending failed:", error);
    res
      .status(500)
      .json({ message: "Failed to send invoice email", error: error.message });
  }
};
