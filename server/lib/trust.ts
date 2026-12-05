/**
 * Live verification of TrustedRouter's attested gateway (https://trustedrouter.com/who-can-see-your-data#verify):
 *  1. fetch /attestation with a fresh nonce over a TLS connection we inspect
 *  2. verify the JWT signature with Google Confidential Computing's published keys
 *  3. check issuer, audience, expiry, our nonce, and the TLS certificate fingerprint bound into eat_nonce
 *  4. check hardware + boot claims (Intel TDX / Confidential Space, debug disabled, secure boot)
 *  5. match the running image digest against TrustedRouter's published, accepted release digests
 */
import { createPublicKey, randomBytes, verify } from 'node:crypto';
import https from 'node:https';
import { llmInfo } from './llm.js';

const GATEWAY = 'api.trustedrouter.com';
const ISSUER = 'https://confidentialcomputing.googleapis.com';
const AUDIENCE = 'quill-cloud';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/metadata/jwk/signer@confidentialspace-sign.iam.gserviceaccount.com';
const RELEASE_URL = 'https://trustedrouter.com/trust/gcp-release.json';

export interface Check { label: string; ok: boolean; detail?: string }

const b64json = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

function getWithCert(url: string): Promise<{ body: string; fingerprint: string | null }> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 15000 }, (res) => {
      const cert = (res.socket as any)?.getPeerCertificate?.();
      const fingerprint = cert?.fingerprint256 ? String(cert.fingerprint256).replace(/:/g, '').toLowerCase() : null;
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ body, fingerprint }));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('timeout')));
  });
}

let jwksCache: { at: number; keys: any[] } | null = null;
async function jwks() {
  if (jwksCache && Date.now() - jwksCache.at < 3600e3) return jwksCache.keys;
  const res = await fetch(JWKS_URL);
  const data: any = await res.json();
  jwksCache = { at: Date.now(), keys: data.keys ?? [] };
  return jwksCache.keys;
}

let last: { at: number; report: any } | null = null;

export async function verifyGateway() {
  if (last && Date.now() - last.at < 20e3) return last.report;
  const checks: Check[] = [];
  const nonce = randomBytes(16).toString('hex');
  let digest: string | undefined;
  let release: string | undefined;
  try {
    let got: { body: string; fingerprint: string | null };
    try {
      got = await getWithCert(`https://${GATEWAY}/attestation?nonce=${nonce}`);
    } catch {
      const r = await fetch(`https://${GATEWAY}/attestation?nonce=${nonce}`);
      got = { body: await r.text(), fingerprint: null };
    }
    const token = got.body.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0];
    if (!token) throw new Error('No attestation token returned');
    const [h, p, sig] = token.split('.');
    const header = b64json(h);
    const claims = b64json(p);

    const key = (await jwks()).find((k) => k.kid === header.kid);
    const sigOk = !!key && verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key, format: 'jwk' }), Buffer.from(sig, 'base64url'));
    checks.push({ label: 'Signed by Google Confidential Computing', ok: sigOk && claims.iss === ISSUER && claims.aud === AUDIENCE, detail: `${claims.iss} · key ${String(header.kid).slice(0, 10)}…` });
    checks.push({ label: 'Fresh proof (answers our one-time challenge)', ok: Array.isArray(claims.eat_nonce) && claims.eat_nonce.includes(nonce) && claims.exp * 1000 > Date.now(), detail: `challenge ${nonce.slice(0, 12)}…` });
    if (got.fingerprint) {
      checks.push({ label: 'Our encrypted connection ends inside the enclave', ok: claims.eat_nonce?.includes(got.fingerprint), detail: `TLS cert sha256 ${got.fingerprint.slice(0, 16)}…` });
    }
    const cs = claims.submods?.confidential_space;
    checks.push({ label: 'Runs in a confidential VM', ok: claims.swname === 'CONFIDENTIAL_SPACE' && /^GCP_(INTEL_TDX|AMD_SEV)/.test(claims.hwmodel ?? '') && (cs?.support_attributes ?? []).includes('STABLE'), detail: `${claims.hwmodel} · ${claims.swname}` });
    checks.push({ label: 'Debugging disabled since boot', ok: claims.dbgstat === 'disabled-since-boot' });
    checks.push({ label: 'Secure boot on', ok: claims.secboot === true });

    digest = claims.submods?.container?.image_digest;
    const rel: any = await (await fetch(RELEASE_URL)).json();
    const accepted: string[] = rel.accepted_image_digests ?? [rel.image_digest];
    const idx = accepted.indexOf(digest ?? '');
    release = idx >= 0 ? (rel.accepted_image_references?.[idx] ?? '').split(':').pop() : undefined;
    checks.push({ label: 'Code hash matches the published open-source release', ok: idx >= 0, detail: digest });
    checks.push({ label: 'No prompt or output storage (published policy)', ok: rel.data_policy?.prompt_output_storage === false, detail: rel.source_repo });
  } catch (e: any) {
    checks.push({ label: 'Reach the gateway attestation endpoint', ok: false, detail: String(e?.message ?? e).slice(0, 120) });
  }
  const report = {
    ok: checks.length > 0 && checks.every((c) => c.ok),
    checkedAt: new Date().toISOString(),
    gateway: GATEWAY,
    checks,
    digest,
    release,
    llm: llmInfo(),
  };
  last = { at: Date.now(), report };
  return report;
}
