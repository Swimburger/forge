export interface GeneratedEventRegistry {
  readonly channels: {
    readonly 'asyncapi:squareEvents': {
      readonly address: 'square.events';
      readonly operation: 'asyncapi:receiveSquareEvents';
      readonly ingress: 'http-webhook' | 'cloudflare-queue' | 'kafka';
    };
  };
  readonly 'asyncapi:order.created': { readonly source: 'order.created'; readonly data: OrderEvent };
  readonly 'asyncapi:order.updated': { readonly source: 'order.updated'; readonly data: OrderEvent };
  readonly 'asyncapi:inventory.count.updated': {
    readonly source: 'inventory.count.updated';
    readonly data: InventoryEvent;
  };
  readonly 'asyncapi:catalog.version.updated': {
    readonly source: 'catalog.version.updated';
    readonly data: { readonly version: number };
  };
  readonly 'asyncapi:payment.updated': {
    readonly source: 'payment.updated';
    readonly data: { readonly id: string; readonly status: string; readonly order_id?: string };
  };
}

interface OrderEvent {
  readonly id: string;
  readonly state: string;
  readonly location_id: string;
}

interface InventoryEvent {
  readonly catalog_object_id: string;
  readonly location_id: string;
  readonly quantity: number;
}
