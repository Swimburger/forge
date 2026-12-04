import { createMcpApplication } from '@cloudflare/mcp';

import { authorization } from './auth.js';
import { events } from './events.js';
import { resources } from './resources.js';
import { tools } from './tools.js';

export const application = createMcpApplication({
  name: 'square-storefront',
  tools,
  resources,
  authorization,
  events,
});
