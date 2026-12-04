import { createWorkersAdapters, createWorkersEntrypoints } from '@cloudflare/mcp/workers';

import { application } from './application.js';

export default createWorkersEntrypoints({
  application,
  adapters: createWorkersAdapters({
    database: 'MCP_STATE',
    eventsQueue: 'MCP_EVENTS',
    deadLetterQueue: 'MCP_EVENTS_DLQ',
    credentialWrappingKey: 'CREDENTIAL_WRAPPING_KEY',
    delivery: ['webhook', 'pull'],
  }),
});
