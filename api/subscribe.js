// Vercel serverless function: adds a sign-up to MailerLite.
// Needs the environment variable MAILERLITE_API_KEY (set it in Vercel, never in the code).
// Joining the group starts the "Christmas Planner – Welcome" automation, which sends the thank-you email.

const GROUP_ID = process.env.MAILERLITE_GROUP_ID || '202349463866442756'; // "Christmas Planner Leads"

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }

  // Honeypot: real people never fill this hidden field, bots usually do.
  if (body.company) return res.status(200).json({ ok: true });

  const name = String(body.name || '').trim().slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254);

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: 'Please enter your first name and a valid email address.' });
  }

  const apiKey = process.env.MAILERLITE_API_KEY;
  if (!apiKey) {
    console.error('MAILERLITE_API_KEY is not set');
    return res.status(500).json({ error: "Sign-up isn't switched on yet. Please try again soon." });
  }

  try {
    const r = await fetch('https://connect.mailerlite.com/api/subscribers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ email, fields: { name }, groups: [GROUP_ID] }),
    });

    if (r.ok) return res.status(200).json({ ok: true });

    const data = await r.json().catch(() => ({}));
    if (r.status === 422) {
      return res.status(400).json({ error: "That email doesn't look quite right. Please check it and try again." });
    }
    console.error('MailerLite error', r.status, JSON.stringify(data));
    return res.status(502).json({ error: 'Something went wrong on our end. Please try again in a minute.' });
  } catch (err) {
    console.error('MailerLite request failed', err);
    return res.status(502).json({ error: 'Something went wrong on our end. Please try again in a minute.' });
  }
};
