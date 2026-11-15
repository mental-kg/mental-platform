export type EventName =
  | 'page_view'
  | 'diagnostic_start'
  | 'diagnostic_finish'
  | 'result_cta_click'
  | 'paywall_view'
  | 'pay_click'
  | 'promo_apply'
  | 'trial_banner_click'
  | 'lesson_start'
  | 'lesson_finish'
  | 'practice_start'
  | 'practice_finish'
  | 'plan_task_open'
  | 'saved_add'
  | 'complaint_sent'
  | 'password_reset_start'
  | 'password_reset_done';

export const propertyNames = [
  'path',
  'src',
  'placement',
  'item_id',
  'variant',
  'reason',
  'plan',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'referrer_host',
] as const;
export type EventProps = Partial<
  Record<(typeof propertyNames)[number], string>
>;
export type AnalyticsEvent = {
  name: EventName;
  props?: EventProps;
  value?: number;
};
