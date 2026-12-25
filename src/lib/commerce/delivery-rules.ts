export type DeliverySettings = {
  countryCode: string;
  freeShippingThresholdKgs: number | null;
  pickupAvailable: boolean;
  freeShippingAvailable: boolean;
};

export const kyrgyzstanDelivery: DeliverySettings = {
  countryCode: 'KG', freeShippingThresholdKgs: 5000,
  pickupAvailable: true, freeShippingAvailable: true,
};
export const cisCarrierUrl = 'https://ponyexpress.ru/';

export function deliveryMethods(countryCode: string, prices: readonly number[], settings: DeliverySettings = kyrgyzstanDelivery): readonly ('PICKUP' | 'FREE_DELIVERY' | 'MANAGER')[] {
  if (prices.some(price => !Number.isSafeInteger(price) || price < 0)) throw new Error('Некорректная стоимость корзины');
  const total = prices.reduce((sum, price) => sum + price, 0);
  if (!Number.isSafeInteger(total)) throw new Error('Слишком большая стоимость корзины');
  if (countryCode !== 'KG' || settings.countryCode !== 'KG') return ['MANAGER'] as const;
  const methods: ('PICKUP' | 'FREE_DELIVERY')[] = [];
  if (settings.pickupAvailable) methods.push('PICKUP');
  if (settings.freeShippingAvailable && settings.freeShippingThresholdKgs !== null && total >= settings.freeShippingThresholdKgs) methods.push('FREE_DELIVERY');
  return methods;
}