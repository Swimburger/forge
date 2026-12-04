export interface GeneratedAuthorizationRegistry {
  readonly providers: {
    readonly square: {
      readonly kind: 'oauth2';
      readonly scopes:
        | 'ITEMS_READ'
        | 'ITEMS_WRITE'
        | 'INVENTORY_READ'
        | 'INVENTORY_WRITE'
        | 'ORDERS_READ'
        | 'ORDERS_WRITE'
        | 'CUSTOMERS_READ'
        | 'CUSTOMERS_WRITE'
        | 'MERCHANT_PROFILE_READ'
        | 'PAYMENTS_WRITE';
    };
  };
}
