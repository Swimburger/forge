export const knownSources = [
  'specs/catalog.openapi.yml',
  'specs/orders.openapi.yml',
  'specs/customers.openapi.yml',
  'specs/inventory.openapi.yml',
  'specs/payments.openapi.yml',
  'specs/orders.asyncapi.yml',
  'specs/inventory.asyncapi.yml',
  'specs/warehouse.openrpc.json',
  'specs/storefront.graphql',
];

export const initialState = {
  initialized: false,
  sourcesAdded: false,
  lintFixed: false,
  cliInitialized: false,
  cliCached: false,
  cliVerified: false,
  mcpInitialized: false,
  mcpVerified: false,
  deployed: false,
  changePrepared: false,
  sources: [],
};

export const projectName = 'Square Storefront';
export const endpoint = 'https://mcp.square-storefront.example';
