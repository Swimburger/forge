import { composeAuthorization, delegatedOAuth, loadGeneratedAuthorization, mcpOAuth } from '@cloudflare/mcp';

import document from './generated/auth.json' with { type: 'json' };
import type { GeneratedAuthorizationRegistry } from './generated/auth.generated.js';
import { squareAccount } from './square.js';

const generated = loadGeneratedAuthorization<GeneratedAuthorizationRegistry>({
  document,
  expectedDigest: 'sha256:0b5c8e5acde1982dfdd0db8403f1c3651f8c233b0f83b36f66f66583a0a9375f',
});

export const authorization = composeAuthorization(generated)
  .mcp(
    mcpOAuth({
      audience: 'https://mcp.square-storefront.example',
      scopes: {
        'storefront:read': ['tools:read', 'events:read'],
        'storefront:write': ['tools:write'],
      },
    }),
  )
  .upstream(
    'square',
    delegatedOAuth({
      account: squareAccount,
      scopesFromOperations: true,
      credentialPolicy: { refreshBeforeExpiry: '5m', revokeOnDisconnect: true },
    }),
  )
  .requireMcpScope('openapi:CreateOrder', 'storefront:write')
  .requireMcpScope('openapi:BatchChangeInventory', 'storefront:write')
  .requireMcpScope('openapi:CreateCustomer', 'storefront:write')
  .requireMcpScope('openapi:CreatePaymentLink', 'storefront:write')
  .build();
