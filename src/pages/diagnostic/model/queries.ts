import { queryOptions } from '@tanstack/react-query';
import { diagnosticApi } from '@/entities/diagnostic';

export const metadataOptions = () =>
  queryOptions({
    queryKey: ['diagnostic', 'metadata'],
    queryFn: ({ signal }) => diagnosticApi.metadata(signal),
    staleTime: 300_000,
    retry: false,
  });
export const activeOptions = () =>
  queryOptions({
    queryKey: ['diagnostic', 'active'],
    queryFn: ({ signal }) => diagnosticApi.active(signal),
    staleTime: 0,
    retry: false,
  });
export const variantName = {
  short: 'Короткий пробник',
  full: 'Полный пробник',
};
export const getVariantName = (variant: keyof typeof variantName | null) =>
  variant ? variantName[variant] : 'Пробник ОРТ';
export const regionNames: Record<string, string> = {
  bishkek: 'Бишкек',
  chuy: 'Чуйская область',
  osh: 'Ошская область',
  'jalal-abad': 'Джалал-Абадская область',
  naryn: 'Нарынская область',
  talas: 'Таласская область',
  'issyk-kul': 'Иссык-Кульская область',
  batken: 'Баткенская область',
};
