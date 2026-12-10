import trackingConfig from '../tracking-config.json';

export const renderTrackingHtml = (html: string, {
  ga4MeasurementId = trackingConfig.ga4MeasurementId,
  legacyGtmEnabled = false,
} = {}) => html
  .replace('"__BRAJMART_CONSENT_VERSION__"', JSON.stringify(trackingConfig.consentVersion))
  .replace('"__BRAJMART_META_PIXEL_ID__"', JSON.stringify(trackingConfig.metaPixelId))
  .replace('"__BRAJMART_GA4_MEASUREMENT_ID__"', JSON.stringify(ga4MeasurementId))
  .replace('"__BRAJMART_LEGACY_GTM__"', String(legacyGtmEnabled));
