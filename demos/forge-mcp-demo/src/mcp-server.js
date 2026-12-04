import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

const moneySchema = z.object({ amount: z.number().int(), currency: z.literal('USD') });
const productSchema = z.object({
  item_id: z.string(),
  variation_id: z.string(),
  name: z.string(),
  category: z.string(),
  price: moneySchema,
  stock_count: z.number().int(),
  location_id: z.string(),
  url: z.string(),
});
const lineItemSchema = z.object({
  variation_id: z.string(),
  name: z.string(),
  quantity: z.number().int(),
});
const orderSchema = z.object({
  order_id: z.string(),
  location_id: z.string(),
  state: z.string(),
  created_at: z.string(),
  customer_id: z.string(),
  total: moneySchema,
  items: z.array(lineItemSchema),
});

const products = [
  {
    item_id: 'ITEM_DEMO_TSHIRT',
    variation_id: 'VAR_DEMO_TSHIRT_MEDIUM',
    name: 'Demo T-shirt',
    category: 'Apparel',
    price: { amount: 2500, currency: 'USD' },
    stock_count: 5,
    location_id: 'L_MAIN',
    url: 'https://square-storefront.example/products/demo-tshirt',
  },
  {
    item_id: 'ITEM_LOGO_TEE',
    variation_id: 'VAR_LOGO_TEE_MEDIUM',
    name: 'Logo T-shirt',
    category: 'Apparel',
    price: { amount: 3000, currency: 'USD' },
    stock_count: 12,
    location_id: 'L_MAIN',
    url: 'https://square-storefront.example/products/logo-tee',
  },
  {
    item_id: 'ITEM_COFFEE_MUG',
    variation_id: 'VAR_COFFEE_MUG',
    name: 'Square Storefront Mug',
    category: 'Accessories',
    price: { amount: 1800, currency: 'USD' },
    stock_count: 24,
    location_id: 'L_MAIN',
    url: 'https://square-storefront.example/products/mug',
  },
];

const orders = [
  {
    order_id: 'ORDER_1048',
    location_id: 'L_MAIN',
    state: 'COMPLETED',
    created_at: '2026-12-04T14:32:00Z',
    customer_id: 'CUSTOMER_ALEX',
    total: { amount: 5000, currency: 'USD' },
    items: [{ variation_id: 'VAR_DEMO_TSHIRT_MEDIUM', name: 'Demo T-shirt', quantity: 2 }],
  },
  {
    order_id: 'ORDER_1047',
    location_id: 'L_MAIN',
    state: 'COMPLETED',
    created_at: '2026-12-04T13:10:00Z',
    customer_id: 'CUSTOMER_JORDAN',
    total: { amount: 4800, currency: 'USD' },
    items: [
      { variation_id: 'VAR_LOGO_TEE_MEDIUM', name: 'Logo T-shirt', quantity: 1 },
      { variation_id: 'VAR_COFFEE_MUG', name: 'Square Storefront Mug', quantity: 1 },
    ],
  },
];

const commonAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const emptyInput = z.object({});
const id = (description) => z.string().min(1).describe(description);
const limit = z.number().int().min(1).max(100).default(20).optional();

function textResult(structuredContent) {
  return {
    content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
    structuredContent,
  };
}

function findProduct(itemId) {
  return products.find((product) => product.item_id === itemId) ?? products[0];
}

function findOrder(orderId) {
  return orders.find((order) => order.order_id === orderId) ?? orders[0];
}

const tools = [
  {
    name: 'search_products',
    title: 'Catalog · Search products',
    source: 'specs/catalog.openapi.yml → catalog.searchProducts',
    input: z.object({
      query: z.string().min(1).describe('Text to match against item names'),
      max_price: z.number().positive().optional().describe('Maximum price in US dollars'),
      category: z.string().optional().describe('Catalog category name'),
      limit,
    }),
    output: z.object({ products: z.array(productSchema), cursor: z.string().optional() }),
    run: ({ query, max_price: maxPrice, category, limit: resultLimit = 20 }) => {
      const words = query.toLowerCase().split(/\s+/);
      const matches = products
        .filter(
          (product) =>
            words.some((word) => product.name.toLowerCase().includes(word)) &&
            (maxPrice === undefined || product.price.amount <= maxPrice * 100) &&
            (category === undefined || product.category.toLowerCase() === category.toLowerCase()),
        )
        .slice(0, resultLimit);
      return { products: matches };
    },
  },
  {
    name: 'get_product',
    title: 'Catalog · Get product',
    source: 'specs/catalog.openapi.yml → catalog.getItem',
    input: z.object({ item_id: id('Square catalog item ID') }),
    output: z.object({ product: productSchema }),
    run: ({ item_id: itemId }) => ({ product: findProduct(itemId) }),
  },
  {
    name: 'list_categories',
    title: 'Catalog · List categories',
    source: 'specs/catalog.openapi.yml → catalog.listCategories',
    input: emptyInput,
    output: z.object({ categories: z.array(z.object({ id: z.string(), name: z.string(), item_count: z.number() })) }),
    run: () => ({
      categories: [
        { id: 'CAT_APPAREL', name: 'Apparel', item_count: 2 },
        { id: 'CAT_ACCESSORIES', name: 'Accessories', item_count: 1 },
      ],
    }),
  },
  {
    name: 'recommend_products',
    title: 'Catalog · Recommend products',
    source: 'specs/storefront.graphql → Query.recommendations',
    input: z.object({ item_id: id('Item to base recommendations on'), limit }),
    output: z.object({ products: z.array(productSchema), reason: z.string() }),
    run: ({ item_id: itemId, limit: resultLimit = 2 }) => ({
      products: products.filter((product) => product.item_id !== itemId).slice(0, resultLimit),
      reason: 'Frequently viewed together',
    }),
  },
  {
    name: 'compare_products',
    title: 'Catalog · Compare products',
    source: 'specs/storefront.graphql → Query.compareProducts',
    input: z.object({ item_ids: z.array(id('Square catalog item ID')).min(2).max(4) }),
    output: z.object({ products: z.array(productSchema) }),
    run: ({ item_ids: itemIds }) => ({ products: itemIds.map(findProduct) }),
  },
  {
    name: 'get_product_media',
    title: 'Catalog · Get product media',
    source: 'specs/catalog.openapi.yml → catalog.getImages',
    input: z.object({ item_id: id('Square catalog item ID') }),
    output: z.object({ images: z.array(z.object({ url: z.string(), caption: z.string() })) }),
    run: ({ item_id: itemId }) => ({
      images: [
        { url: `https://square-storefront.example/media/${itemId.toLowerCase()}-front.jpg`, caption: 'Front view' },
        { url: `https://square-storefront.example/media/${itemId.toLowerCase()}-back.jpg`, caption: 'Back view' },
      ],
    }),
  },
  {
    name: 'check_availability',
    title: 'Inventory · Check availability',
    source: 'specs/inventory.openapi.yml → inventory.retrieveCount',
    input: z.object({
      variation_id: id('Square catalog variation ID'),
      location_id: id('Square location ID'),
    }),
    output: z.object({ variation_id: z.string(), location_id: z.string(), state: z.string(), quantity: z.number() }),
    run: ({ variation_id: variationId, location_id: locationId }) => {
      const product = products.find((item) => item.variation_id === variationId) ?? products[0];
      return { variation_id: variationId, location_id: locationId, state: 'IN_STOCK', quantity: product.stock_count };
    },
  },
  {
    name: 'list_store_stock',
    title: 'Inventory · List store stock',
    source: 'specs/inventory.openapi.yml → inventory.batchRetrieveCounts',
    input: z.object({ location_id: id('Square location ID'), low_stock_only: z.boolean().default(false).optional() }),
    output: z.object({
      counts: z.array(z.object({ variation_id: z.string(), quantity: z.number(), state: z.string() })),
    }),
    run: ({ low_stock_only: lowStockOnly = false }) => ({
      counts: products
        .filter((product) => !lowStockOnly || product.stock_count <= 5)
        .map((product) => ({ variation_id: product.variation_id, quantity: product.stock_count, state: 'IN_STOCK' })),
    }),
  },
  {
    name: 'get_size_availability',
    title: 'Inventory · Get size availability',
    source: 'specs/inventory.openapi.yml → inventory.retrieveVariations',
    input: z.object({ item_id: id('Square catalog item ID'), location_id: id('Square location ID') }),
    output: z.object({ sizes: z.array(z.object({ size: z.string(), quantity: z.number() })) }),
    run: () => ({
      sizes: [
        { size: 'small', quantity: 2 },
        { size: 'medium', quantity: 5 },
        { size: 'large', quantity: 1 },
      ],
    }),
  },
  {
    name: 'get_restock_date',
    title: 'Inventory · Get restock date',
    source: 'specs/warehouse.openrpc.json → warehouse.nextRestock',
    input: z.object({ variation_id: id('Catalog variation ID'), location_id: id('Square location ID') }),
    output: z.object({ expected_at: z.string(), incoming_quantity: z.number(), purchase_order_id: z.string() }),
    run: () => ({ expected_at: '2026-12-08T15:00:00Z', incoming_quantity: 25, purchase_order_id: 'PO_8842' }),
  },
  {
    name: 'find_nearby_stock',
    title: 'Inventory · Find nearby stock',
    source: 'specs/inventory.openapi.yml → inventory.searchLocations',
    input: z.object({
      variation_id: id('Catalog variation ID'),
      postal_code: z.string().min(5),
      radius_miles: z.number().positive().default(25).optional(),
    }),
    output: z.object({
      locations: z.array(
        z.object({ location_id: z.string(), name: z.string(), miles: z.number(), quantity: z.number() }),
      ),
    }),
    run: () => ({
      locations: [
        { location_id: 'L_MAIN', name: 'Main Street', miles: 1.8, quantity: 5 },
        { location_id: 'L_POPUP', name: 'Market Pop-up', miles: 4.2, quantity: 3 },
      ],
    }),
  },
  {
    name: 'list_orders',
    title: 'Orders · List orders',
    source: 'specs/orders.openapi.yml → orders.searchOrders',
    input: z.object({
      location_id: id('Square location ID'),
      state: z.enum(['OPEN', 'COMPLETED', 'CANCELED']).optional(),
      limit,
    }),
    output: z.object({
      orders: z.array(
        z.object({ order_id: z.string(), state: z.string(), created_at: z.string(), total: moneySchema }),
      ),
    }),
    run: ({ state, limit: resultLimit = 20 }) => ({
      orders: orders
        .filter((order) => state === undefined || order.state === state)
        .slice(0, resultLimit)
        .map(({ order_id, state: orderState, created_at, total }) => ({
          order_id,
          state: orderState,
          created_at,
          total,
        })),
    }),
  },
  {
    name: 'get_order',
    title: 'Orders · Get order',
    source: 'specs/orders.openapi.yml → orders.getOrder',
    input: z.object({ order_id: id('Square order ID') }),
    output: z.object({ order: orderSchema }),
    run: ({ order_id: orderId }) => ({ order: findOrder(orderId) }),
  },
  {
    name: 'list_order_items',
    title: 'Orders · List order items',
    source: 'specs/orders.openapi.yml → orders.getOrder',
    input: z.object({ order_id: id('Square order ID') }),
    output: z.object({
      order_id: z.string(),
      items: z.array(lineItemSchema),
    }),
    run: ({ order_id: orderId }) => ({ order_id: orderId, items: findOrder(orderId).items }),
  },
  {
    name: 'estimate_shipping',
    title: 'Orders · Estimate shipping',
    source: 'specs/orders.openapi.yml → orders.calculateFulfillment',
    input: z.object({ postal_code: z.string().min(5), item_ids: z.array(id('Catalog item ID')).min(1) }),
    output: z.object({ service: z.string(), estimated_days: z.number(), cost: moneySchema }),
    run: () => ({ service: 'USPS Ground Advantage', estimated_days: 3, cost: { amount: 595, currency: 'USD' } }),
  },
  {
    name: 'get_return_policy',
    title: 'Orders · Get return policy',
    source: 'specs/storefront.graphql → Query.returnPolicy',
    input: z.object({ item_id: id('Catalog item ID') }),
    output: z.object({ return_window_days: z.number(), condition: z.string(), final_sale: z.boolean() }),
    run: () => ({ return_window_days: 30, condition: 'Unworn with original tags', final_sale: false }),
  },
  {
    name: 'get_customer',
    title: 'Customers · Get customer',
    source: 'specs/customers.openapi.yml → customers.retrieveCustomer',
    input: z.object({ customer_id: id('Square customer ID') }),
    output: z.object({ customer: z.object({ id: z.string(), given_name: z.string(), created_at: z.string() }) }),
    run: ({ customer_id: customerId }) => ({
      customer: { id: customerId, given_name: 'Alex', created_at: '2026-08-14T16:20:00Z' },
    }),
  },
  {
    name: 'list_saved_products',
    title: 'Customers · List saved products',
    source: 'specs/customers.openapi.yml → customers.listCards',
    input: z.object({ customer_id: id('Square customer ID') }),
    output: z.object({ products: z.array(productSchema) }),
    run: () => ({ products: [products[0], products[2]] }),
  },
  {
    name: 'get_loyalty_status',
    title: 'Customers · Get loyalty status',
    source: 'specs/customers.openapi.yml → loyalty.retrieveAccount',
    input: z.object({ customer_id: id('Square customer ID') }),
    output: z.object({ points: z.number(), tier: z.string(), next_reward_at: z.number() }),
    run: () => ({ points: 84, tier: 'Member', next_reward_at: 100 }),
  },
  {
    name: 'list_addresses',
    title: 'Customers · List addresses',
    source: 'specs/customers.openapi.yml → customers.retrieveCustomer',
    input: z.object({ customer_id: id('Square customer ID') }),
    output: z.object({
      addresses: z.array(
        z.object({ locality: z.string(), administrative_district: z.string(), postal_code: z.string() }),
      ),
    }),
    run: () => ({ addresses: [{ locality: 'Austin', administrative_district: 'TX', postal_code: '78701' }] }),
  },
  {
    name: 'get_customer_size',
    title: 'Customers · Get preferred size',
    source: 'specs/customers.openapi.yml → customers.retrieveCustomAttribute',
    input: z.object({ customer_id: id('Square customer ID') }),
    output: z.object({ apparel_size: z.string(), source: z.string() }),
    run: () => ({ apparel_size: 'medium', source: 'customer_profile' }),
  },
  {
    name: 'get_payment',
    title: 'Payments · Get payment',
    source: 'specs/payments.openapi.yml → payments.getPayment',
    input: z.object({ payment_id: id('Square payment ID') }),
    output: z.object({
      payment: z.object({ id: z.string(), status: z.string(), amount: moneySchema, order_id: z.string() }),
    }),
    run: ({ payment_id: paymentId }) => ({
      payment: {
        id: paymentId,
        status: 'COMPLETED',
        amount: { amount: 5000, currency: 'USD' },
        order_id: 'ORDER_1048',
      },
    }),
  },
  {
    name: 'list_payments',
    title: 'Payments · List payments',
    source: 'specs/payments.openapi.yml → payments.listPayments',
    input: z.object({ location_id: id('Square location ID'), begin_time: z.string().optional(), limit }),
    output: z.object({ payments: z.array(z.object({ id: z.string(), status: z.string(), amount: moneySchema })) }),
    run: () => ({
      payments: [
        { id: 'PAYMENT_1048', status: 'COMPLETED', amount: { amount: 5000, currency: 'USD' } },
        { id: 'PAYMENT_1047', status: 'COMPLETED', amount: { amount: 4800, currency: 'USD' } },
      ],
    }),
  },
  {
    name: 'get_refund',
    title: 'Payments · Get refund',
    source: 'specs/payments.openapi.yml → refunds.getPaymentRefund',
    input: z.object({ refund_id: id('Square refund ID') }),
    output: z.object({
      refund: z.object({ id: z.string(), status: z.string(), amount: moneySchema, reason: z.string() }),
    }),
    run: ({ refund_id: refundId }) => ({
      refund: {
        id: refundId,
        status: 'COMPLETED',
        amount: { amount: 1800, currency: 'USD' },
        reason: 'Customer return',
      },
    }),
  },
  {
    name: 'list_disputes',
    title: 'Payments · List disputes',
    source: 'specs/payments.openapi.yml → disputes.listDisputes',
    input: z.object({ state: z.enum(['INQUIRY_EVIDENCE_REQUIRED', 'PROCESSING', 'WON', 'LOST']).optional(), limit }),
    output: z.object({
      disputes: z.array(z.object({ id: z.string(), state: z.string(), amount: moneySchema, due_at: z.string() })),
    }),
    run: () => ({
      disputes: [
        {
          id: 'DISPUTE_27',
          state: 'INQUIRY_EVIDENCE_REQUIRED',
          amount: { amount: 2500, currency: 'USD' },
          due_at: '2026-12-10T23:59:59Z',
        },
      ],
    }),
  },
  {
    name: 'get_payout_status',
    title: 'Payments · Get payout status',
    source: 'specs/payments.openapi.yml → payouts.getPayout',
    input: z.object({ payout_id: id('Square payout ID') }),
    output: z.object({
      payout: z.object({ id: z.string(), status: z.string(), amount: moneySchema, arrival_date: z.string() }),
    }),
    run: ({ payout_id: payoutId }) => ({
      payout: { id: payoutId, status: 'PAID', amount: { amount: 98400, currency: 'USD' }, arrival_date: '2026-12-05' },
    }),
  },
  {
    name: 'get_store_details',
    title: 'Storefront · Get store details',
    source: 'specs/storefront.graphql → Query.store',
    input: emptyInput,
    output: z.object({ name: z.string(), currency: z.string(), timezone: z.string(), primary_location_id: z.string() }),
    run: () => ({
      name: 'Square Storefront',
      currency: 'USD',
      timezone: 'America/Chicago',
      primary_location_id: 'L_MAIN',
    }),
  },
  {
    name: 'list_promotions',
    title: 'Storefront · List promotions',
    source: 'specs/storefront.graphql → Query.promotions',
    input: z.object({ active_only: z.boolean().default(true).optional() }),
    output: z.object({
      promotions: z.array(z.object({ code: z.string(), description: z.string(), ends_at: z.string() })),
    }),
    run: () => ({
      promotions: [{ code: 'HOLIDAY10', description: '10% off apparel', ends_at: '2026-12-31T23:59:59Z' }],
    }),
  },
  {
    name: 'get_buying_guide',
    title: 'Storefront · Get buying guide',
    source: 'specs/storefront.graphql → Query.buyingGuide',
    input: z.object({ category: z.string(), topic: z.string().optional() }),
    output: z.object({ title: z.string(), guidance: z.array(z.string()) }),
    run: ({ category }) => ({
      title: `${category} buying guide`,
      guidance: ['Check the size chart', 'Review current availability', 'Returns accepted within 30 days'],
    }),
  },
  {
    name: 'find_store',
    title: 'Storefront · Find store',
    source: 'specs/storefront.graphql → Query.locations',
    input: z.object({ postal_code: z.string().min(5), radius_miles: z.number().positive().default(25).optional() }),
    output: z.object({
      locations: z.array(z.object({ id: z.string(), name: z.string(), address: z.string(), miles: z.number() })),
    }),
    run: () => ({
      locations: [
        { id: 'L_MAIN', name: 'Main Street', address: '100 Main St, Austin, TX', miles: 1.8 },
        { id: 'L_POPUP', name: 'Market Pop-up', address: '500 Market Ave, Austin, TX', miles: 4.2 },
      ],
    }),
  },
  {
    name: 'list_featured_products',
    title: 'Storefront · List featured products',
    source: 'specs/storefront.graphql → Query.featuredProducts',
    input: z.object({ limit }),
    output: z.object({ products: z.array(productSchema) }),
    run: ({ limit: resultLimit = 3 }) => ({ products: products.slice(0, resultLimit) }),
  },
  {
    name: 'get_gift_guide',
    title: 'Storefront · Get gift guide',
    source: 'specs/storefront.graphql → Query.giftGuide',
    input: z.object({ max_price: z.number().positive().optional(), recipient: z.string().optional() }),
    output: z.object({ products: z.array(productSchema), message: z.string() }),
    run: ({ max_price: maxPrice }) => ({
      products: products.filter((product) => maxPrice === undefined || product.price.amount <= maxPrice * 100),
      message: 'Popular gifts available at the Main Street location',
    }),
  },
];

function createServer() {
  const server = new McpServer({ name: 'square-storefront', version: '1.0.0' });

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: `${tool.title}. Source: ${tool.source}.`,
        inputSchema: tool.input,
        outputSchema: tool.output,
        annotations: commonAnnotations,
      },
      async (input) => textResult(tool.run(input)),
    );
  }

  const resources = [
    {
      name: 'product-model',
      uri: 'forge://square-storefront/product',
      title: 'Unified product model',
      value: { product: 'Square Storefront', operations: 186, events: 24, rpcMethods: 11, graphqlFields: 38 },
    },
    {
      name: 'source-portfolio',
      uri: 'forge://square-storefront/sources',
      title: 'Source portfolio',
      value: { sources: 9, formats: { OpenAPI: 5, AsyncAPI: 2, OpenRPC: 1, GraphQL: 1 } },
    },
    {
      name: 'search-provenance',
      uri: 'forge://square-storefront/provenance/search-products',
      title: 'search_products provenance',
      value: {
        source: 'specs/catalog.openapi.yml',
        operation: 'catalog.searchProducts',
        request: 'GET https://api.square-storefront.example/products',
      },
    },
    {
      name: 'deployment-profile',
      uri: 'forge://square-storefront/deployment',
      title: 'Deployment profile',
      value: {
        access: 'Square OAuth, read-only',
        endpoint: 'https://mcp.square-storefront.example',
        status: 'healthy',
      },
    },
  ];

  for (const resource of resources) {
    server.registerResource(
      resource.name,
      resource.uri,
      {
        title: resource.title,
        description: 'Generated by Forge from the Square storefront API portfolio',
        mimeType: 'application/json',
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(resource.value, null, 2),
          },
        ],
      }),
    );
  }

  return server;
}

void serveStdio(createServer);
