import nodemailer from 'nodemailer';

/**
 * Sends the verification and reset-password emails.
 *   SMTP_URL   e.g. smtps://user:password@smtp.example.com:465 (any email provider's SMTP details)
 *   MAIL_FROM  e.g. "Daily Bible <hello@yourdomain.com>"
 *   MAIL_DRIVER=console prints emails to the log instead (for trying things out)
 * With neither, email is off: sign-up and sign-in still work, and "Forgot password?" is hidden.
 */
export function createMailer(env = process.env) {
  if (env.SMTP_URL) {
    const transport = nodemailer.createTransport(env.SMTP_URL);
    const from = env.MAIL_FROM || 'Daily Bible <no-reply@localhost>';
    return { enabled: true, send: (message) => transport.sendMail({ from, ...message }) };
  }
  if (env.MAIL_DRIVER === 'console') {
    return {
      enabled: true,
      send: async (m) => console.log(`[mail] to ${m.to}\n[mail] subject: ${m.subject}\n[mail] ${m.text.replace(/\n/g, '\n[mail] ')}`),
    };
  }
  return { enabled: false, send: async () => {} };
}
