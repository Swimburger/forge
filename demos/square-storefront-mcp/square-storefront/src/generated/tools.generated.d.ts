export interface GeneratedToolRegistry {
  readonly 'openapi:SearchCatalogItems': {
    readonly name: 'catalog_searchCatalogItems';
    readonly input: { readonly body: { readonly text_filter: string; readonly limit?: number } };
    readonly output: { readonly items: readonly Record<string, unknown>[] };
  };
  readonly 'openapi:BatchRetrieveInventoryCounts': {
    readonly name: 'inventory_batchRetrieveInventoryCounts';
    readonly input: {
      readonly body: { readonly catalog_object_ids: readonly string[]; readonly location_ids: readonly string[] };
    };
    readonly output: { readonly counts: readonly Record<string, unknown>[] };
  };
  readonly 'openapi:SearchOrders': {
    readonly name: 'orders_searchOrders';
    readonly input: { readonly body: { readonly location_ids: readonly string[]; readonly limit?: number } };
    readonly output: { readonly orders: readonly Record<string, unknown>[] };
  };
  readonly 'openapi:RetrieveCatalogObject': {
    readonly name: 'catalog_retrieveCatalogObject';
    readonly input: { readonly object_id: string; readonly include_related_objects?: boolean };
    readonly output: { readonly object: CatalogObject; readonly related_objects?: readonly CatalogObject[] };
  };
  readonly 'openapi:ListCatalog': {
    readonly name: 'catalog_listCatalog';
    readonly input: { readonly types?: readonly CatalogObjectType[]; readonly cursor?: string };
    readonly output: { readonly objects: readonly CatalogObject[]; readonly cursor?: string };
  };
  readonly 'openapi:BatchChangeInventory': {
    readonly name: 'inventory_batchChangeInventory';
    readonly input: { readonly idempotency_key: string; readonly changes: readonly InventoryChange[] };
    readonly output: {
      readonly counts: readonly Record<string, unknown>[];
      readonly changes: readonly InventoryChange[];
    };
  };
  readonly 'openapi:RetrieveOrder': {
    readonly name: 'orders_retrieveOrder';
    readonly input: { readonly order_id: string };
    readonly output: { readonly order: Order };
  };
  readonly 'openapi:CreateOrder': {
    readonly name: 'orders_createOrder';
    readonly input: {
      readonly idempotency_key: string;
      readonly order: Pick<Order, 'location_id' | 'line_items'>;
    };
    readonly output: { readonly order: Order };
  };
  readonly 'openapi:SearchCustomers': {
    readonly name: 'customers_searchCustomers';
    readonly input: { readonly query: Record<string, unknown>; readonly limit?: number; readonly cursor?: string };
    readonly output: { readonly customers: readonly Customer[]; readonly cursor?: string };
  };
  readonly 'openapi:RetrieveCustomer': {
    readonly name: 'customers_retrieveCustomer';
    readonly input: { readonly customer_id: string };
    readonly output: { readonly customer: Customer };
  };
  readonly 'openapi:CreateCustomer': {
    readonly name: 'customers_createCustomer';
    readonly input: {
      readonly given_name: string;
      readonly family_name?: string;
      readonly email_address?: string;
      readonly phone_number?: string;
      readonly idempotency_key: string;
    };
    readonly output: { readonly customer: Customer };
  };
  readonly 'openapi:CreatePaymentLink': {
    readonly name: 'checkout_createPaymentLink';
    readonly input: {
      readonly idempotency_key: string;
      readonly order: Pick<Order, 'location_id' | 'line_items'>;
      readonly checkout_options?: Record<string, unknown>;
    };
    readonly output: {
      readonly payment_link: { readonly id: string; readonly url: string };
      readonly related_resources?: Record<string, unknown>;
    };
  };
}

type CatalogObjectType = 'ITEM' | 'CATEGORY' | 'MODIFIER_LIST' | 'TAX' | 'DISCOUNT';

interface CatalogObject {
  readonly id: string;
  readonly type: CatalogObjectType | 'ITEM_VARIATION';
  readonly version: number;
  readonly data: { readonly variations?: readonly { readonly id: string }[]; readonly [key: string]: unknown };
}

interface InventoryChange {
  readonly type: 'PHYSICAL_COUNT' | 'ADJUSTMENT' | 'TRANSFER';
  readonly catalog_object_id: string;
  readonly location_id: string;
  readonly quantity: string;
}

interface Order {
  readonly id?: string;
  readonly location_id: string;
  readonly state?: string;
  readonly line_items: readonly Record<string, unknown>[];
}

interface Customer {
  readonly id: string;
  readonly given_name?: string;
  readonly family_name?: string;
  readonly email_address?: string;
  readonly phone_number?: string;
}
