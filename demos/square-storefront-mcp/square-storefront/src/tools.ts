import { composeTools, loadGeneratedTools } from '@cloudflare/mcp';

import document from './generated/tools.json' with { type: 'json' };
import type { GeneratedToolRegistry } from './generated/tools.generated.js';
import { suggestReorders } from './custom-tools.js';

type GeneratedCustomer = GeneratedToolRegistry['openapi:SearchCustomers']['output']['customers'][number];

const generated = loadGeneratedTools<GeneratedToolRegistry>({
  document,
  expectedDigest: 'sha256:ade0c47cebaf55edab0d1d7765572dd993f9992be68bd47e41784cd319cecb66',
});

export const tools = composeTools(generated)
  .rename('openapi:SearchCatalogItems', 'search_products')
  .rename('openapi:RetrieveCatalogObject', 'get_product')
  .rename('openapi:ListCatalog', 'list_catalog')
  .rename('openapi:BatchRetrieveInventoryCounts', 'check_inventory')
  .rename('openapi:BatchChangeInventory', 'adjust_inventory')
  .rename('openapi:SearchOrders', 'list_orders')
  .rename('openapi:RetrieveOrder', 'get_order')
  .rename('openapi:CreateOrder', 'create_order')
  .rename('openapi:SearchCustomers', 'search_customers')
  .rename('openapi:RetrieveCustomer', 'get_customer')
  .rename('openapi:CreateCustomer', 'create_customer')
  .rename('openapi:CreatePaymentLink', 'create_payment_link')
  .mapInput('openapi:SearchCatalogItems', ({ query, limit }) => ({ body: { text_filter: query, limit } }))
  .mapOutput('openapi:SearchCatalogItems', ({ items }) => ({ products: items }))
  .authorize('openapi:CreateOrder', ({ principal, input }) =>
    principal.claims.squareLocationIds.includes(input.order.location_id),
  )
  .confirm('openapi:BatchChangeInventory', ({ input }) => ({
    title: 'Adjust Square inventory?',
    description: `${input.changes.length} inventory count changes`,
  }))
  .confirm('openapi:CreatePaymentLink', ({ input }) => ({
    title: 'Create a customer payment link?',
    description: `${input.order.line_items.length} line items`,
  }))
  .intercept('openapi:SearchCustomers', {
    result: ({ result }) => ({ ...result, customers: result.customers.map(redactCustomer) }),
  })
  .add(suggestReorders)
  .build();

function redactCustomer(customer: GeneratedCustomer) {
  const { email_address: _email, phone_number: _phone, ...safe } = customer;
  return safe;
}
