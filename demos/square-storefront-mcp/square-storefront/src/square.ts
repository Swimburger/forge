import { defineVendorEvents, hmacSha256Webhook } from '@cloudflare/mcp';

export const squareEvents = defineVendorEvents({
  verification: hmacSha256Webhook({
    signatureHeader: 'x-square-hmacsha256-signature',
    secret: 'SQUARE_WEBHOOK_SIGNATURE_KEY',
    signedContent: ({ request, rawBody }) => `${request.url}${rawBody}`,
  }),
  normalize(payload) {
    return {
      id: `square:${payload.event_id}`,
      tenantId: payload.merchant_id,
      type: payload.type,
      occurredAt: payload.created_at,
      data: payload.data,
    };
  },
});
