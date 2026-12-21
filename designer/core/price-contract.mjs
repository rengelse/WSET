/** Neutral website markup contract. Amount is the original unconverted price.
 * Unknown or request-only prices have no machine-readable price attributes. */
export function priceAttributes(amount,currency,kind='fixed'){
 if(!['fixed','from'].includes(kind)||typeof amount!=='number'||!Number.isFinite(amount)||amount<0||typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency))return '';
 return ` data-wset-price="${amount}" data-wset-currency="${currency}" data-wset-price-kind="${kind}"`;
}
