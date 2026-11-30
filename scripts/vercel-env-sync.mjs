// Copies the GitHub environment's settings into the Vercel project before a deploy (deploy.yml), so the
// GitHub environments `development` and `production` are the one place the app's settings are kept.
// Vercel needs them in the project itself: `vercel pull` reads them for the build, and the server reads them
// again at run time.
//
// Reads (all from the workflow's env):
//   VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID   the project to write to
//   VERCEL_ENV                                       `preview` (GitHub development) or `production`
//   GH_VARS                                          toJSON(vars) of the GitHub environment
//   SYNC_SECRETS                                     names of the secrets to copy, separated by spaces; each
//                                                    one passed to the step by name (env: NAME: secrets.NAME)
//
// Every variable, and every secret named in SYNC_SECRETS, with a value is upserted for that Vercel
// environment, except the deploy's own settings (VERCEL_*, APP_DOMAIN_ALIAS, API_ORIGIN, github_token). Variables are stored as plain text,
// secrets encrypted. Secrets are named one by one, never passed as toJSON(secrets): a step gets only the
// secrets it needs. Upsert only: a value set by hand in Vercel and absent here stays.
//
// Values are never printed; only names.
const { VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID, VERCEL_ENV } = process.env;
const SKIP = /^(VERCEL_|APP_DOMAIN_ALIAS$|API_ORIGIN$|GITHUB_TOKEN$|ACTIONS_)/i;

function fail(message) {
  console.log(`::error::${message}`);
  process.exit(1);
}

for (const name of ['VERCEL_TOKEN', 'VERCEL_ORG_ID', 'VERCEL_PROJECT_ID', 'VERCEL_ENV']) {
  if (!process.env[name]) fail(`${name} is not set.`);
}
if (!['preview', 'production'].includes(VERCEL_ENV)) fail(`VERCEL_ENV must be preview or production, not "${VERCEL_ENV}".`);

const entries = [];
const add = (json, type) => {
  for (const [key, value] of Object.entries(JSON.parse(json || '{}'))) {
    if (SKIP.test(key) || typeof value !== 'string' || value === '') continue;
    entries.push({ key, value, type, target: [VERCEL_ENV] });
  }
};
add(process.env.GH_VARS, 'plain');
const secretNames = (process.env.SYNC_SECRETS ?? '').split(/\s+/).filter(Boolean);
add(JSON.stringify(Object.fromEntries(secretNames.map((name) => [name, process.env[name] ?? '']))), 'encrypted');
if (entries.length === 0) fail('The GitHub environment has no settings to copy.');

const team = VERCEL_ORG_ID.startsWith('team_') ? `&teamId=${VERCEL_ORG_ID}` : '';
const res = await fetch(`https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/env?upsert=true${team}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${VERCEL_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(entries),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) fail(`Vercel answered ${res.status}: ${body.error?.message ?? 'no message'}.`);
const failed = (body.failed ?? []).map((f) => `${f.error?.envVarKey ?? '?'} (${f.error?.message ?? 'failed'})`);
if (failed.length > 0) fail(`Not saved in Vercel: ${failed.join(', ')}.`);

const names = entries.map((e) => e.key).sort();
console.log(`Vercel ${VERCEL_ENV}: ${names.length} settings set: ${names.join(' ')}`);
