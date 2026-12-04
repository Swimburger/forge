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
}
