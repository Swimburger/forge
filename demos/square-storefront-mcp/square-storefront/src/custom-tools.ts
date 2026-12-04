import { defineTool } from '@cloudflare/mcp';

export const suggestReorders = defineTool({
  id: 'storefront:suggest-reorders',
  name: 'suggest_reorders',
  description: 'Suggest variations to reorder using current Square inventory and recent order velocity.',
  inputSchema: {
    type: 'object',
    properties: {
      location_id: { type: 'string' },
      days: { type: 'integer', minimum: 1, maximum: 90, default: 30 },
    },
    required: ['location_id'],
    additionalProperties: false,
  },
  requires: ['openapi:ListCatalog', 'openapi:BatchRetrieveInventoryCounts', 'openapi:SearchOrders'],
  async execute(input, context) {
    const catalog = await context.tools.call('openapi:ListCatalog', { types: ['ITEM'] });
    const variationIds = catalog.objects.flatMap((item) => item.data.variations ?? []).map((variation) => variation.id);
    const [inventory, orders] = await Promise.all([
      context.tools.call('openapi:BatchRetrieveInventoryCounts', {
        body: { location_ids: [input.location_id], catalog_object_ids: variationIds },
      }),
      context.tools.call('openapi:SearchOrders', {
        body: { location_ids: [input.location_id], limit: 100 },
      }),
    ]);
    return context.analytics.suggestReorders({ inventory, orders, days: input.days });
  },
});
