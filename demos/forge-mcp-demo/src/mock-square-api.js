import { createServer } from 'node:http';

export const mockProducts = [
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

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(`${JSON.stringify(value)}\n`);
}

export async function startMockSquareApi() {
  const requests = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://mock.square.local');
    requests.push({ method: request.method, path: url.pathname, search: url.search });

    if (request.method === 'GET' && url.pathname === '/v2/catalog/search') {
      const query = (url.searchParams.get('query') ?? '').toLowerCase();
      const limit = Number.parseInt(url.searchParams.get('limit') ?? '20', 10);
      const products = mockProducts
        .filter((product) => product.name.toLowerCase().includes(query))
        .slice(0, Number.isNaN(limit) ? 20 : limit);
      sendJson(response, 200, { products });
      return;
    }

    const inventoryMatch = url.pathname.match(/^\/v2\/inventory\/counts\/([^/]+)$/);
    if (request.method === 'GET' && inventoryMatch) {
      const variationId = decodeURIComponent(inventoryMatch[1]);
      const product = mockProducts.find((item) => item.variation_id === variationId);
      if (!product) {
        sendJson(response, 404, { error: 'variation_not_found' });
        return;
      }
      sendJson(response, 200, {
        variation_id: variationId,
        location_id: url.searchParams.get('location_id') ?? product.location_id,
        state: 'IN_STOCK',
        quantity: product.stock_count,
      });
      return;
    }

    sendJson(response, 404, { error: 'route_not_found' });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  server.unref();
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Mock Square API did not bind to a TCP port.');
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    requests,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}
