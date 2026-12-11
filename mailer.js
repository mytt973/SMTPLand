import nodemailer from 'nodemailer';

// Retourne une fonction send({ subject, text, replyTo }) qui passe par le SMTP Brevo.
export function createMailer(env) {
  if (!env.BREVO_SMTP_LOGIN || !env.BREVO_SMTP_KEY) {
    throw new Error('Configurer BREVO_SMTP_LOGIN et BREVO_SMTP_KEY.');
  }
  const address = env.EMAIL_USER || 'etapresmydigitalschool@yahoo.com';
  const transport = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com',
    port: 2525, // Render gratuit bloque 25, 465 et 587
    secure: false,
    requireTLS: true, // connexion chiffrée obligatoire (STARTTLS)
    auth: { user: env.BREVO_SMTP_LOGIN, pass: env.BREVO_SMTP_KEY },
    connectionTimeout: 15_000,
  });
  return ({ subject, text, replyTo }) =>
    transport.sendMail({ from: address, to: address, replyTo, subject, text });
}
