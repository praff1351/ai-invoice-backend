const transporter = require("../utils/nodeMailer.js");

exports.sendInvoiceEmail = async (to, subject, html) => {
  const mailOptions = {
    from: `"Invoice App" <${process.env.GMAIL_USER_EMAIL}>`,
    to,
    subject,
    html,
  };

  return transporter.sendMail(mailOptions);
};
