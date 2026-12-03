const numberFormat = new Intl.NumberFormat('ru-KG', {
  maximumFractionDigits: 2,
});

export const formatNumber = (value: number) => numberFormat.format(value);
export const money = (value: number) => formatNumber(value) + ' сом';
