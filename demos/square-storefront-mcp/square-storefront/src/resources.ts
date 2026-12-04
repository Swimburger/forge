import { composeResources, defineResource, loadGeneratedResources } from '@cloudflare/mcp';

import document from './generated/resources.json' with { type: 'json' };
import type { GeneratedResourceRegistry } from './generated/resources.generated.js';

const generated = loadGeneratedResources<GeneratedResourceRegistry>({
  document,
  expectedDigest: 'sha256:93636dc1cfafa8986a692b6cc74fac85154bb4937c7916d70186340a043103c5',
});

const storefrontPolicy = defineResource({
  id: 'storefront:policy',
  uri: 'storefront://policy',
  name: 'Storefront agent policy',
  mimeType: 'application/json',
  async read({ settings }) {
    return {
      reorderThreshold: settings.reorderThreshold,
      writableLocations: settings.writableLocations,
      confirmationRequired: ['inventory.adjust', 'order.create', 'payment-link.create'],
    };
  },
});

export const resources = composeResources(generated)
  .rename('openapi-resource:CatalogObject', 'storefront://products/{object_id}')
  .rename('openapi-resource:Order', 'storefront://orders/{order_id}')
  .authorize('openapi-resource:Customer', ({ principal }) => principal.scopes.includes('storefront:read'))
  .intercept('openapi-resource:Customer', {
    result: ({ result }) => {
      const { email_address: _email, phone_number: _phone, ...customer } = result.customer;
      return { ...result, customer };
    },
  })
  .add(storefrontPolicy)
  .build();
