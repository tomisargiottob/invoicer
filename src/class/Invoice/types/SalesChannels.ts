export type SalesChannel = 'tiendanube' | 'mercadolibre' | 'mercadopago'

export const salesChannelNames: Record<SalesChannel, string> = {
  tiendanube: 'Tiendanube',
  mercadolibre: 'Mercado Libre',
  mercadopago: 'Mercado Pago',
};
