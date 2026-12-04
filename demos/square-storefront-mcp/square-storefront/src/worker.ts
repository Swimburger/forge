import { createWorkersAdapters, createWorkersEntrypoints } from '@cloudflare/mcp/workers';

import { application } from './application.js';

export default createWorkersEntrypoints({
  application,
  adapters: createWorkersAdapters({
    database: 'MCP_STATE',
    deliveryQueue: 'MCP_EVENT_DELIVERY',
    deliveryDeadLetterQueue: 'MCP_EVENT_DELIVERY_DLQ',
    credentialWrappingKey: 'CREDENTIAL_WRAPPING_KEY',
  }),
});
