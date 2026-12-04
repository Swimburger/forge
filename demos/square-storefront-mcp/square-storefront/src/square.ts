import {
  defineIngressAdapter,
  hmacSha256Webhook,
  httpWebhookIngress,
  type EventNormalizerContext,
  type OAuthAccountContext,
  type UpstreamAccount,
} from '@cloudflare/mcp';

interface SquareWebhookPayload {
  readonly event_id: string;
  readonly merchant_id: string;
  readonly type: string;
  readonly created_at: string;
  readonly data?: { readonly id?: string; readonly [key: string]: unknown };
}

export const squareWebhookIngress = httpWebhookIngress({
  verifier: hmacSha256Webhook({
    signatureHeader: 'x-square-hmacsha256-signature',
    secret: 'SQUARE_WEBHOOK_SIGNATURE_KEY',
    signedContent: ({ request, rawBody }) => `${request.url}${rawBody}`,
  }),
});

export const squareBackfillIngress = defineIngressAdapter({
  id: 'square:backfill',
  operation: 'asyncapi:receiveSquareEvents',
  async *receive({ cursor, services }) {
    yield* services.squareEvents.list({ after: cursor, limit: 100 });
  },
});

export function squareAccount({ principal }: OAuthAccountContext): UpstreamAccount {
  return {
    tenantId: principal.tenantId,
    externalAccountId: principal.claims.squareMerchantId,
  };
}

export function normalizeSquareEvent({ event, payload }: EventNormalizerContext<SquareWebhookPayload>) {
  return {
    id: `square:${payload.event_id}`,
    tenantId: payload.merchant_id,
    type: event.publicType,
    occurredAt: payload.created_at,
    subject: payload.data?.id,
    data: payload.data,
  };
}
