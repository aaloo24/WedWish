// WedWish email check. Run it with:
//   npm run check:email
// It sends one test email to EMAIL_FROM. It never prints your password.
import net from 'node:net';
import tls from 'node:tls';

const env = (name) => (process.env[name] ?? '').trim();
const host = env('SMTP_HOST');
const port = Number(env('SMTP_PORT') || 587);
const user = env('SMTP_USER');
const password = env('SMTP_PASSWORD').replace(/\s+/g, '');
const from = env('EMAIL_FROM') || user;

const stop = (what, fix) => {
  console.log(`FAIL  ${what}\n      Fix: ${fix}`);
  process.exit(1);
};
const pass = (what) => console.log(`PASS  ${what}`);

if (!host || !user || !password) stop('Email settings', 'Fill in SMTP_HOST, SMTP_USER and SMTP_PASSWORD in .env.local, then save the file.');
if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(user) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)) stop('Email address', 'SMTP_USER and EMAIL_FROM should be full email addresses.');
if (host === 'smtp.gmail.com' && password.length !== 16) stop('App password length', 'A Gmail app password has exactly 16 letters. Your normal Gmail password will not work.');
pass('Email settings are filled in');

let socket;
let waiting;
let buffer = '';
const onData = (chunk) => {
  buffer += chunk;
  // A reply is complete when a line has a space, not a dash, after its 3-digit code.
  const done = buffer.match(/^(?:\d{3}-.*\r?\n)*(\d{3})(?: .*)?\r?\n/);
  if (done && waiting) {
    buffer = buffer.slice(done[0].length);
    const resolve = waiting;
    waiting = undefined;
    resolve({ code: Number(done[1]), text: done[0].trim() });
  }
};
const lost = (error) => stop(`Connection to ${host} (${error?.code ?? 'closed'})`, 'Check your internet and SMTP_HOST. Some office, college or antivirus networks block email port 587, so try a mobile hotspot.');
const attach = (s) => {
  socket = s;
  s.setEncoding('utf8');
  s.on('data', onData);
  s.on('error', lost);
  s.setTimeout(20000, () => lost({ code: 'TIMEOUT' }));
};
const reply = () => new Promise((resolve) => { waiting = resolve; onData(''); });
const send = (line) => { const r = reply(); socket.write(line + '\r\n'); return r; };
const expect = (r, code, what, fix) => { if (r.code !== code) stop(`${what} (code ${r.code})`, fix); };

attach(net.connect(port, host));
expect(await reply(), 220, 'Mail server greeting', 'Check SMTP_HOST and SMTP_PORT.');
expect(await send('EHLO wedwish.local'), 250, 'Mail server hello', 'Check SMTP_HOST and SMTP_PORT.');
expect(await send('STARTTLS'), 220, 'Secure connection', 'SMTP_PORT should be 587.');

const plain = socket;
plain.removeAllListeners('data');
plain.removeAllListeners('error');
plain.setTimeout(0);
const secure = tls.connect({ socket: plain, servername: host });
await new Promise((resolve) => { secure.once('error', lost); secure.once('secureConnect', resolve); });
secure.removeListener('error', lost);
buffer = '';
attach(secure);
pass('Secure connection to the mail server');

expect(await send('EHLO wedwish.local'), 250, 'Mail server hello', 'Run the test again in a minute.');
const login = await send('AUTH PLAIN ' + Buffer.from(`\0${user}\0${password}`).toString('base64'));
if (login.code === 535 && host !== 'smtp.gmail.com') {
  stop(`The mail service refused the sign-in for ${user}`, 'Copy the login and the SMTP key again from the mail service, with no spaces. Your normal password will not work.');
}
if (login.code === 535) {
  stop(`Google refused the sign-in for ${user}`, [
    'Make a new app password while logged in as exactly this address.',
    '      1. Open https://myaccount.google.com/apppasswords and check the account picture at the top right.',
    '      2. Create one, copy the 16 letters, and paste them after SMTP_PASSWORD= in .env.local.',
    '      3. Save the file, then run this check again.',
  ].join('\n'));
}
expect(login, 235, 'Sign-in', 'Run the test again in a minute.');
pass('Mail server accepts your sign-in');

expect(await send(`MAIL FROM:<${from}>`), 250, 'Sender address', 'EMAIL_FROM should be an address your mail service has confirmed as yours. For Gmail, use the same as SMTP_USER.');
expect(await send(`RCPT TO:<${from}>`), 250, 'Recipient address', 'Check EMAIL_FROM.');
expect(await send('DATA'), 354, 'Sending', 'Run the test again in a minute.');
const message = [
  `From: WedWish <${from}>`,
  `To: <${from}>`,
  'Subject: WedWish email test',
  `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
  `Message-ID: <${Date.now()}.wedwish@${from.split('@')[1]}>`,
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=utf-8',
  '',
  'Your WedWish email settings work.',
  'Guests will get their gift confirmation links from this address.',
  '.',
].join('\r\n');
expect(await send(message), 250, 'Sending', 'Your account may have reached its daily limit. Try again tomorrow.');
socket.write('QUIT\r\n');
pass('Test email sent');
console.log(`\nAll good. Check the inbox of ${from}, and the Spam folder too.`);
process.exit(0);
