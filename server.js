import { createApp, parseOrigins } from './app.js';
import { createMailer } from './mailer.js';

const allowedOrigins = parseOrigins(process.env.ALLOWED_ORIGINS);
if (allowedOrigins.size === 0) console.warn('ALLOWED_ORIGINS est vide : tous les appels seront refusés.');

const app = createApp({
  allowedOrigins,
  sendMail: createMailer(process.env),
  maxPerHour: Number(process.env.MAX_EMAILS_PER_HOUR) || 60,
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', (err) => {
  if (err) throw err;
  console.log(`API démarrée sur le port ${port}. Sites autorisés : ${[...allowedOrigins].join(', ') || 'aucun'}`);
});
