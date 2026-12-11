import express from 'express';

const EMAIL_RE = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]+$/;
const HOUR = 60 * 60 * 1000;

// "https://monsite.fr/contact, https://autre.com/" -> Set des origines
export function parseOrigins(value = '') {
  return new Set(
    value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        if (!/^https?:\/\//i.test(s)) {
          throw new Error(`ALLOWED_ORIGINS : "${s}" doit commencer par http:// ou https://`);
        }
        return new URL(s).origin;
      }),
  );
}

export function createApp({ allowedOrigins, sendMail, maxPerHour = 60 }) {
  const app = express();
  app.disable('x-powered-by');
  let sentAt = [];

  app.get('/health', (req, res) => res.json({ ok: true }));

  // Seuls les sites de ALLOWED_ORIGINS passent
  app.use('/send', (req, res, next) => {
    const origin = req.get('origin');
    res.vary('Origin');
    if (!origin || !allowedOrigins.has(origin)) {
      return res.status(403).json({ ok: false, error: 'Origine non autorisée.' });
    }
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.post('/send', express.json({ limit: '10kb' }), async (req, res) => {
    const { nom, email } = req.body ?? {};
    const cleanNom = typeof nom === 'string' ? nom.replace(/\p{Cc}+/gu, ' ').trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';

    if (!cleanNom || cleanNom.length > 100) {
      return res.status(400).json({ ok: false, error: 'Nom manquant ou trop long.' });
    }
    if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ ok: false, error: 'Email invalide.' });
    }

    const now = Date.now();
    sentAt = sentAt.filter((t) => now - t < HOUR);
    if (sentAt.length >= maxPerHour) {
      return res.status(429).json({ ok: false, error: 'Trop de demandes, réessayez plus tard.' });
    }
    sentAt.push(now);

    const provenance = req.get('origin');
    try {
      await sendMail({
        subject: `Nouveau contact : ${cleanNom}`,
        text: `Nom : ${cleanNom}\nEmail : ${cleanEmail}\nProvenance : ${provenance}\n`,
        replyTo: cleanEmail,
      });
      res.json({ ok: true });
    } catch (err) {
      console.error("Échec de l'envoi :", err.message);
      res.status(502).json({ ok: false, error: "L'email n'a pas pu être envoyé." });
    }
  });

  app.use((req, res) => res.status(404).json({ ok: false, error: 'Route inconnue.' }));

  // JSON mal formé, corps trop gros...
  app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ ok: false, error: 'Requête invalide.' });
  });

  return app;
}
