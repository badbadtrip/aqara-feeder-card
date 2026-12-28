import { defaultConfig } from '../defaults.js';
import { t } from '../i18n.js';

/** Field definitions for the visual config editor, grouped into 4 clean sections. */
export function editorSections(lang, integration) {
  var l = lang || 'en';
  var defaults = defaultConfig(l);
  var isZha = integration === 'zha';
  var generalFields = [
    { key: 'language', label: t(l, 'editor_lang_label'), type: 'select', default: 'en', options: [
      { value: 'en', label: t(l, 'editor_lang_en') },
      { value: 'ru', label: t(l, 'editor_lang_ru') },
      { value: 'auto', label: t(l, 'editor_lang_auto') },
    ] },
    { key: 'device_id', label: t(l, 'editor_device_id'), type: 'device', default: '' },
    { key: 'integration', label: t(l, 'editor_integration'), type: 'select', default: 'zigbee2mqtt', options: [
      { value: 'zigbee2mqtt', label: t(l, 'editor_integration_z2m') },
      { value: 'zha', label: t(l, 'editor_integration_zha') },
    ] },
  ];
  if (!isZha) {
    generalFields.push({ key: 'topic', label: t(l, 'editor_topic'), type: 'text', default: 'zigbee2mqtt/Feeder/set', hint: t(l, 'editor_topic_hint') });
  }
  generalFields.push(
    { type: 'grid', fields: [
      { key: 'title', label: t(l, 'editor_title'), type: 'text', default: defaults.title },
      { key: 'icon', label: t(l, 'editor_icon'), type: 'text', default: '🐱', hint: t(l, 'editor_icon_hint') },
    ] },
    { type: 'grid', fields: [
      { key: 'max_schedules', label: t(l, 'editor_max_schedules'), type: 'number', default: 6 },
      { key: 'quick_feed_default', label: t(l, 'editor_quick_feed_default'), type: 'number', default: 0, hint: t(l, 'editor_quick_feed_default_hint') },
    ] },
    { key: 'vibration_enabled', label: t(l, 'editor_vibration'), type: 'checkbox', default: true },
    { key: 'sound_enabled', label: t(l, 'editor_sound'), type: 'checkbox', default: false },
  );
  if (!isZha) {
    generalFields.push({ key: 'mqtt_retain', label: t(l, 'editor_mqtt_retain'), type: 'checkbox', default: false, hint: t(l, 'editor_mqtt_retain_hint') });
  }
  return [
    {
      key: 'general',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
      title: t(l, 'editor_general_title'),
      description: t(l, 'editor_general_desc'),
      fields: generalFields
    },
    {
      key: 'colors',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
      title: t(l, 'editor_colors_title'),
      description: t(l, 'editor_colors_desc'),
      fields: [
        { type: 'grid', fields: [
          { key: 'color_accent',   label: t(l, 'editor_color_accent'),   type: 'color', default: 'rgb(255,218,120)' },
          { key: 'color_positive', label: t(l, 'editor_color_positive'), type: 'color', default: 'rgb(206,245,149)' },
          { key: 'color_danger',   label: t(l, 'editor_color_danger'),   type: 'color', default: 'rgb(255,145,138)' },
          { key: 'color_warning',  label: t(l, 'editor_color_warning'),  type: 'color', default: 'rgb(255,181,129)' },
          { key: 'color_card_bg',  label: t(l, 'editor_color_card_bg'),  type: 'color', default: '#111318' },
          { key: 'color_block_bg', label: t(l, 'editor_color_block_bg'), type: 'color', default: '#1c1f27' },
          { key: 'color_block_bg2', label: t(l, 'editor_color_block_bg2'), type: 'color', default: '#262a35' },
        ] },
      ]
    },
    {
      key: 'labels',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
      title: t(l, 'editor_labels_title'),
      description: t(l, 'editor_labels_desc'),
      fields: [
        { type: 'grid', fields: [
          { key: 'label_schedule',       label: t(l, 'editor_label_schedule'),       type: 'text', default: defaults.label_schedule },
          { key: 'label_feed',           label: t(l, 'editor_label_feed'),           type: 'text', default: defaults.label_feed },
          { key: 'label_settings',       label: t(l, 'editor_label_settings'),       type: 'text', default: defaults.label_settings },
          { key: 'label_portions_today', label: t(l, 'editor_label_portions_today'), type: 'text', default: defaults.label_portions_today },
          { key: 'label_grams_today',    label: t(l, 'editor_label_grams_today'),    type: 'text', default: defaults.label_grams_today },
          { key: 'label_per_portion',    label: t(l, 'editor_label_per_portion'),    type: 'text', default: defaults.label_per_portion },
          { key: 'label_status_passed',  label: t(l, 'editor_label_status_passed'),  type: 'text', default: defaults.label_status_passed },
          { key: 'label_status_next',    label: t(l, 'editor_label_status_next'),    type: 'text', default: defaults.label_status_next },
          { key: 'label_status_pending', label: t(l, 'editor_label_status_pending'), type: 'text', default: defaults.label_status_pending },
        ] },
      ]
    },
    {
      key: 'entities',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
      title: t(l, 'editor_entities_title'),
      description: t(l, 'editor_entities_desc'),
      fields: [
        { type: 'subheader', label: t(l, 'editor_ent_group_sched') },
        { key: 'entity_schedule', label: t(l, 'editor_entity_schedule'), type: 'entity', default: 'sensor.feeder_schedule' },
        { key: 'entity_schedule_pretty', label: t(l, 'editor_entity_schedule_pretty'), type: 'entity', default: '', optional: true },
        { type: 'subheader', label: t(l, 'editor_ent_group_stats') },
        { key: 'entity_portions_day', label: t(l, 'editor_entity_portions_day'), type: 'entity', default: '', optional: true },
        { key: 'entity_weight_day', label: t(l, 'editor_entity_weight_day'), type: 'entity', default: '', optional: true },
        { key: 'entity_feeding_source', label: t(l, 'editor_entity_feeding_source'), type: 'entity', default: 'sensor.feeder_feeding_source' },
        { key: 'entity_feeding_size', label: t(l, 'editor_entity_feeding_size'), type: 'entity', default: 'sensor.feeder_feeding_size' },
        { type: 'subheader', label: t(l, 'editor_ent_group_ctrl') },
        { key: 'entity_portion_weight', label: t(l, 'editor_entity_portion_weight'), type: 'entity', default: 'number.feeder_portion_weight' },
        { key: 'entity_serving_size', label: t(l, 'editor_entity_serving_size'), type: 'entity', default: 'number.feeder_serving_size' },
        { key: 'entity_mode', label: t(l, 'editor_entity_mode'), type: 'entity', default: 'select.feeder_mode' },
        { type: 'subheader', label: t(l, 'editor_ent_group_dev') },
        { key: 'entity_child_lock', label: t(l, 'editor_entity_child_lock'), type: 'entity', default: 'switch.feeder_child_lock' },
        { key: 'entity_led', label: t(l, 'editor_entity_led'), type: 'entity', default: 'switch.feeder_led_indicator' },
        { key: 'entity_error', label: t(l, 'editor_entity_error'), type: 'entity', default: 'binary_sensor.feeder_error' },
        { key: 'entity_update', label: t(l, 'editor_entity_update'), type: 'entity', default: 'update.feeder' },
        { key: 'entity_feed', label: t(l, 'editor_entity_feed'), type: 'entity', default: '', optional: true },
        { key: 'entity_food_level', label: t(l, 'editor_entity_food_level'), type: 'entity', default: '', optional: true },
      ]
    },
    {
      key: 'extra',
      icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
      title: t(l, 'editor_extra_title'),
      description: t(l, 'editor_extra_desc'),
      fields: [
        { key: 'extra_entities', type: 'extra_list', default: [] },
      ]
    },
  ];
}
