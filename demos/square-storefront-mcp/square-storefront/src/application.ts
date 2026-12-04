import { createMcpApplication, delegatedOAuth, mcpOAuth } from '@cloudflare/mcp';

import { squareEvents } from './square.js';
import { tools } from './tools.js';

export const application = createMcpApplication({
  name: 'square-storefront',
  tools,
  authentication: mcpOAuth({
    audience: 'https://mcp.square-storefront.example',
    scopes: ['tools:read', 'events:read'],
  }),
  upstreams: {
    square: delegatedOAuth({
      authorizationServer: 'https://connect.squareup.com/oauth2',
      account: ({ principal }) => principal.claims.squareMerchantId,
      scopesFromTools: true,
    }),
  },
  events: squareEvents,
});
