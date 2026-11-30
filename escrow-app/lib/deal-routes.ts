import type { z } from 'zod';
import { openDb } from './db';
import { errorResponse, parseBody, readJson } from './http';
import { withDeal, type DealTransaction } from './service';
import { ownedSession } from './session';

type Context = { params: Promise<{ id: string }> };

export function dealPost<T>(schema: z.ZodType<T>, execute: (deal: DealTransaction, body: T) => Promise<void | { waybill: string }>) {
  return async (request: Request, context: Context) => {
    try {
      const id = (await context.params).id;
      const raw = await readJson(request);
      const view = await withDeal(openDb(), ownedSession(request), id, async deal => {
        const extras = await execute(deal, parseBody(raw, schema));
        return { ...await deal.view(), ...extras };
      });
      return Response.json(view);
    } catch (error) { return errorResponse(error); }
  };
}
