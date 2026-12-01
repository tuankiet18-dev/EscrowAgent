import type { z } from 'zod';
import { openDb } from './db';
import { readAccess, partyView, privateJson, requireStaff, sessionForDeal, withoutPhotoCode } from './deal-access';
import { DomainError, type Party } from './domain/types';
import { errorResponse, invalid, parseBody, readJson } from './http';
import { withDeal, type DealTransaction } from './service';

type Context = { params: Promise<{ id: string }> };
type Permission = Party | 'either' | 'arbiter';
type Actor<P extends Permission> = P extends 'either' ? Party : P;

export function dealPost<S extends z.ZodRawShape, P extends Permission>(schema: z.ZodObject<S>, permission: P,
    execute: (deal: DealTransaction, body: z.output<z.ZodObject<S>>, actor: Actor<P>) => Promise<void | { waybill: string }>) {
  return async (request: Request, context: Context) => {
    try {
      const id = (await context.params).id;
      if (permission === 'arbiter') await requireStaff(request);
      const db = openDb();
      const scope = permission === 'arbiter' ? await sessionForDeal(db, id) : await readAccess(db, request, id);
      const actor = typeof scope === 'string' ? 'arbiter' : scope.role;
      if (permission !== 'either' && permission !== actor) throw new DomainError('Forbidden');
      const raw = await readJson(request);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid();
      const { role: _legacyRole, ...input } = raw as Record<string, unknown>;
      // Shared schemas from the single-browser client still require an actor field.
      const body = parseBody('role' in schema.shape ? {...input, role:actor} : input, schema);
      const view = await withDeal(db, scope, id, async deal => {
        const extras = await execute(deal, body, actor as Actor<P>);
        const result = { ...await deal.view(), ...extras };
        return typeof scope === 'string' ? withoutPhotoCode(result) : partyView(deal.tx, id, scope.role, result);
      });
      return privateJson(view);
    } catch (error) { return errorResponse(error); }
  };
}
