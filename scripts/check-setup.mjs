// WedWish setup check. Run it with:
//   node --env-file=.env.local scripts/check-setup.mjs
// It tests the Supabase connection and never prints your keys.

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
const publicKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
const secretKey = (process.env.SUPABASE_SECRET_KEY ?? '').trim();

let failed = 0;
const pass = (what) => console.log(`PASS  ${what}`);
const fail = (what, fix) => {
  failed++;
  console.log(`FAIL  ${what}\n      Fix: ${fix}`);
};

// 1. Do the three values look right?
const urlOk = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url);
urlOk
  ? pass('Project URL looks right')
  : fail('Project URL', url ? 'It should look like https://xxxx.supabase.co with nothing after ".co".' : 'NEXT_PUBLIC_SUPABASE_URL is empty.');

const publicOk = publicKey.startsWith('sb_publishable_');
publicOk
  ? pass('Publishable key looks right')
  : fail('Publishable key', publicKey.startsWith('sb_secret_')
      ? 'You pasted the SECRET key on the publishable line. Swap them.'
      : 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY should start with sb_publishable_');

const secretOk = secretKey.startsWith('sb_secret_');
secretOk
  ? pass('Secret key looks right')
  : fail('Secret key', secretKey.startsWith('sb_publishable_')
      ? 'You pasted the publishable key on the secret line. Swap them.'
      : 'SUPABASE_SECRET_KEY should start with sb_secret_');

// 2. Does Supabase accept them?
async function call(what, path, key, fix) {
  try {
    const res = await fetch(url + path, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    res.ok ? pass(what) : fail(`${what} (code ${res.status})`, fix);
  } catch (error) {
    fail(`${what} (${error.cause?.code ?? error.name})`, 'Check your internet, the project URL, and that the project is not paused.');
  }
}

if (urlOk && publicOk) {
  await call('Login service accepts the publishable key', '/auth/v1/settings', publicKey, 'Copy the publishable key again from Settings > API Keys.');
}
if (urlOk && secretOk) {
  await call('Login service accepts the secret key', '/auth/v1/admin/users?per_page=1', secretKey, 'Copy the secret key again from Settings > API Keys.');
  await call('Database answers', '/rest/v1/', secretKey, 'Check that the Data API is on in your Supabase project settings.');
}

console.log(failed ? `\n${failed} check(s) failed. Your keys were not shown above.` : '\nAll good. Supabase is connected.');
process.exitCode = failed ? 1 : 0;
