export type SalesChannel = 'tiendanube' | 'mercadolibre' | 'mercadopago'

export const salesChannelNames: Record<SalesChannel, string> = {
  tiendanube: 'Tiendanube',
  mercadolibre: 'Mercado Libre',
  mercadopago: 'Mercado Pago',
};

export const salesChannels = Object.keys(salesChannelNames) as SalesChannel[];

export const getSalesChannelLogo = (channel: SalesChannel) => `/channels/${channel}.svg`;
