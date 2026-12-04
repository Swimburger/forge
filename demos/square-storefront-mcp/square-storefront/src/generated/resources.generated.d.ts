export interface GeneratedResourceRegistry {
  readonly 'openapi-resource:CatalogObject': {
    readonly uri: `square://catalog/${string}`;
    readonly value: {
      readonly object: Record<string, unknown>;
      readonly related_objects?: readonly Record<string, unknown>[];
    };
  };
  readonly 'openapi-resource:Order': {
    readonly uri: `square://orders/${string}`;
    readonly value: { readonly order: Record<string, unknown> };
  };
  readonly 'openapi-resource:Customer': {
    readonly uri: `square://customers/${string}`;
    readonly value: { readonly customer: Record<string, unknown> };
  };
  readonly 'openapi-resource:Locations': {
    readonly uri: 'square://locations';
    readonly value: { readonly locations: readonly Record<string, unknown>[] };
  };
}
