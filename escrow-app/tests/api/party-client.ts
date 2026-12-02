import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { DealResponseSchema } from '../../lib/api-types';

export const accessSchema = readFileSync(new URL('../fixtures/deal-access.sql', import.meta.url), 'utf8');
export const wireView = DealResponseSchema.extend({secretCode:z.string().optional()});
export const staffFixture = 'staff-fixture';
const origin = 'https://example.test';
export function tokenFrom(link: string) {
  const token = new URLSearchParams(new URL(link, origin).hash.slice(1)).get('t');
  if (!token) throw new Error('Missing credential in fixture link');
  return token;
}

type Created = {viewerRole:string; accessLinks:{self:string; invite:string}};
export function partyHeaders(draft: Created, role: string = 'buyer') {
  return {authorization:'Bearer ' + tokenFrom(draft.accessLinks[role === draft.viewerRole ? 'self' : 'invite'])};
}
export function staffPost(body: object) {
  return new Request(origin, {method:'POST', headers:{'x-staff-key':staffFixture,'content-type':'application/json'},
    body:JSON.stringify(body)});
}
export function partyRequest(draft: Created, body: object | FormData = {}, defaultRole = 'buyer') {
  const role = body instanceof FormData ? body.get('role') : 'role' in body ? body.role : defaultRole;
  if (role === 'arbiter') return staffPost(body);
  const headers = new Headers(partyHeaders(draft, String(role ?? defaultRole)));
  if (body instanceof FormData) {
    const form = new FormData();
    for (const [name,value] of body) if (name !== 'role') form.append(name,value);
    return new Request(origin,{method:'POST',headers,body:form});
  }
  const {role:_role, ...fields} = body as {role?:string};
  headers.set('content-type','application/json');
  return new Request(origin, {method:'POST',headers,body:JSON.stringify(fields)});
}

/** Ví bên kia bị giấu (null); ví người xem và khoản giữ hộ phải đúng. Dùng khi một test đọc giao dịch bằng nhiều vai. */
export function balancesLike(full: {buyer:number; escrow:number; seller:number}) {
  return {
    $$typeof: Symbol.for('jest.asymmetricMatcher'),
    asymmetricMatch(got: {buyer:number|null; escrow:number; seller:number|null} | undefined) {
      return !!got && got.escrow === full.escrow
        && (got.buyer === null || got.buyer === full.buyer) && (got.seller === null || got.seller === full.seller)
        && (got.buyer !== null || got.seller !== null);
    },
    toString() { return 'balancesLike'; },
    getExpectedType() { return 'object'; },
    toAsymmetricMatcher() { return 'balancesLike(' + JSON.stringify(full) + ')'; },
  };
}
