import { composeEvents, defineEvent, loadGeneratedEvents } from '@cloudflare/mcp';

import document from './generated/events.json' with { type: 'json' };
import type { GeneratedEventRegistry } from './generated/events.generated.js';
import { normalizeSquareEvent, squareBackfillIngress, squareWebhookIngress } from './square.js';

const generated = loadGeneratedEvents<GeneratedEventRegistry>({
  document,
  expectedDigest: 'sha256:1bacb59eb8653b4cf0313fa4ef022ca8e9971d9fdf2553d597b6df9f5e341a2d',
});

const lowStock = defineEvent({
  id: 'storefront:inventory.low',
  type: 'storefront.inventory.low',
  description: 'A catalog variation fell below the storefront reorder threshold.',
  deriveFrom: 'asyncapi:inventory.count.updated',
  when: ({ occurrence, settings }) => occurrence.data.quantity <= settings.reorderThreshold,
});

export const events = composeEvents(generated)
  .replaceIngressAdapter('asyncapi:receiveSquareEvents:webhook', squareWebhookIngress)
  .addIngressAdapter(squareBackfillIngress)
  .normalize('asyncapi:receiveSquareEvents', normalizeSquareEvent)
  .rename('asyncapi:order.created', 'storefront.order.created')
  .rename('asyncapi:inventory.count.updated', 'storefront.inventory.changed')
  .filter('asyncapi:payment.updated', ({ occurrence }) => occurrence.data.status !== 'DRAFT')
  .authorizeDelivery(({ principal, occurrence }) => principal.tenantId === occurrence.tenantId)
  .add(lowStock)
  .build();
