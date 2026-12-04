import { composeTools, loadGeneratedTools } from '@cloudflare/mcp';

import document from './generated/tools.json' with { type: 'json' };
import type { GeneratedToolRegistry } from './generated/tools.generated.js';

const generated = loadGeneratedTools<GeneratedToolRegistry>({
  document,
  expectedDigest: 'sha256:7b81605c8f04b33dc654b1e701c5cb7997e7f14983768e89767986e7563d81cf',
});

export const tools = composeTools(generated)
  .rename('openapi:SearchCatalogItems', 'search_products')
  .rename('openapi:BatchRetrieveInventoryCounts', 'check_inventory')
  .rename('openapi:SearchOrders', 'list_orders')
  .build();
