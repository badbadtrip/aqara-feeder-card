const ENTITY_ROLES = [
  { key: 'entity_schedule', domain: 'sensor', terms: ['schedule'], translationKeys: ['schedule'], uniqueSuffixes: ['schedule'] },
  { key: 'entity_portion_weight', domain: 'number', terms: ['portionweight', 'weightperportion'], translationKeys: ['portion_weight'], uniqueSuffixes: ['portion_weight'] },
  { key: 'entity_serving_size', domain: 'number', terms: ['servingsize', 'servingtodispense'], translationKeys: ['serving_size'], uniqueSuffixes: ['serving_size'] },
  { key: 'entity_feeding_source', domain: 'sensor', terms: ['feedingsource'], translationKeys: ['last_feeding_source'], uniqueSuffixes: ['last_feeding_source'] },
  { key: 'entity_feeding_size', domain: 'sensor', terms: ['feedingsize'], translationKeys: ['last_feeding_size'], uniqueSuffixes: ['last_feeding_size'] },
  { key: 'entity_portions_day', domain: 'sensor', terms: ['portionsperday', 'portionsday', 'portionsdispensedtoday', 'portionsdispensed'], translationKeys: ['portions_dispensed_today'], uniqueSuffixes: ['portions_dispensed'] },
  { key: 'entity_weight_day', domain: 'sensor', terms: ['weightperday', 'weightday', 'gramsperday', 'weightdispensedtoday', 'weightdispensed'], translationKeys: ['weight_dispensed_today'], uniqueSuffixes: ['weight_dispensed'] },
  { key: 'entity_mode', domain: 'select', terms: ['mode'], translationKeys: ['feeding_mode'], uniqueSuffixes: ['feeding_mode'] },
  { key: 'entity_child_lock', domain: 'switch', terms: ['childlock'], translationKeys: ['child_lock'], uniqueSuffixes: ['child_lock'] },
  { key: 'entity_led', domain: 'switch', terms: ['ledindicator', 'led'], translationKeys: ['led_indicator'], uniqueSuffixes: ['disable_led_indicator'] },
  { key: 'entity_error', domain: 'binary_sensor', terms: ['error', 'errordetected', 'problem'], translationKeys: ['error_detected'], uniqueSuffixes: ['error_detected'] },
  { key: 'entity_update', domain: 'update', terms: ['firmware', 'update'], translationKeys: [], uniqueSuffixes: ['firmware_update'] },
  { key: 'entity_feed', domain: 'button', terms: ['feed'], translationKeys: ['feed'], uniqueSuffixes: ['feeding'] },
];

export const FEEDER_ENTITY_KEYS = ENTITY_ROLES.map(function(role) { return role.key; });
export const FEEDER_CONFIG_KEYS = ['integration', 'topic', 'zha_schedule'].concat(FEEDER_ENTITY_KEYS);

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function roleFor(entity) {
  var entityId = entity.entity_id || '';
  var domain = entityId.split('.')[0];
  var objectId = normalize(entityId.replace(/_\d+$/, '').split('.')[1]);
  var names = [entity.original_name, entity.name].map(normalize);
  var candidates = [objectId].concat(names);
  if (candidates.some(function(value) { return value.endsWith('schedulepretty'); })) return undefined;

  if (entity.platform === 'zha') {
    var translationKey = entity.translation_key;
    var uniqueId = String(entity.unique_id || '');
    var byMeta = ENTITY_ROLES.find(function(role) {
      if (role.domain !== domain) return false;
      if (translationKey && role.translationKeys.indexOf(translationKey) !== -1) return true;
      return role.uniqueSuffixes.some(function(suffix) { return uniqueId.endsWith('-' + suffix); });
    });
    if (byMeta) return byMeta;
  }

  return ENTITY_ROLES.find(function(role) {
    if (role.domain !== domain) return false;
    if (role.key === 'entity_update' && candidates.includes('feeder')) return true;
    return role.terms.some(function(term) {
      return candidates.some(function(value) { return value.endsWith(term); });
    });
  });
}

/** Map a device's entity registry rows to the feeder's known controls. */
export function mapFeederEntities(deviceId, entities) {
  var mapped = {};
  (entities || []).forEach(function(entity) {
    if (entity.device_id !== deviceId || entity.disabled_by) return;
    if (entity.platform !== 'mqtt' && entity.platform !== 'zha') return;
    var role = roleFor(entity);
    if (role && !mapped[role.key]) mapped[role.key] = entity.entity_id;
  });
  return mapped;
}

const ZHA_MEAL_FIELDS = ['enabled', 'days', 'hour', 'minute', 'portions'];

/** Map the Aqara C1 ZHA quirk's four meal slots, status and apply entities. */
export function mapZhaSchedule(deviceId, entities) {
  var found = { slots: {} };
  (entities || []).forEach(function(entity) {
    if (entity.device_id !== deviceId || entity.disabled_by || entity.platform !== 'zha') return;
    var uniqueId = String(entity.unique_id || '');
    var originalName = String(entity.original_name || '');
    var meal = uniqueId.match(/-meal_(\d+)_(enabled|days|hour|minute|portions)$/) ||
      originalName.match(/^meal (\d+) (enabled|days|hour|minute|portions)$/i);
    if (meal) {
      var number = parseInt(meal[1], 10);
      var field = meal[2].toLowerCase();
      if (!Number.isFinite(number)) return;
      if (!found.slots[number]) found.slots[number] = {};
      found.slots[number][field] = entity.entity_id;
      return;
    }
    if (uniqueId.endsWith('-schedule_status') || entity.translation_key === 'schedule_status') {
      found.status = entity.entity_id;
    } else if (uniqueId.endsWith('-apply_schedule') || entity.translation_key === 'apply_schedule') {
      found.apply = entity.entity_id;
    }
  });
  var slots = Object.keys(found.slots).map(Number).sort(function(a, b) { return a - b; }).map(function(number) {
    var slot = found.slots[number];
    return ZHA_MEAL_FIELDS.every(function(field) { return !!slot[field]; }) ? slot : null;
  }).filter(Boolean);
  if (!found.status || !found.apply || !slots.length) return '';
  return { status: found.status, apply: found.apply, slots: slots };
}

/** Resolve which Zigbee integration owns a device. */
export function deviceIntegration(device, entities) {
  var hasZha = false;
  var hasMqtt = false;
  var id = device && device.id;
  (entities || []).forEach(function(entity) {
    if (!id || entity.device_id !== id || entity.disabled_by) return;
    if (entity.platform === 'zha') hasZha = true;
    else if (entity.platform === 'mqtt') hasMqtt = true;
  });
  ((device && device.identifiers) || []).forEach(function(identifier) {
    if (!Array.isArray(identifier)) return;
    if (identifier[0] === 'zha') hasZha = true;
    else if (identifier[0] === 'mqtt') hasMqtt = true;
  });
  if (hasZha) return 'zha';
  return hasMqtt ? 'zigbee2mqtt' : '';
}

/** Keep likely feeders in the chooser while allowing unknown Aqara/Z2M/ZHA names. */
export function findFeederDevices(devices, entities) {
  return (devices || []).filter(function(device) {
    if (device.disabled_by || device.entry_type === 'service') return false;
    if (!deviceIntegration(device, entities)) return false;
    var mapped = mapFeederEntities(device.id, entities);
    var name = normalize([device.name, device.name_by_user, device.model, device.manufacturer].join(' '));
    var hasSchedule = !!mapped.entity_schedule;
    var hasControl = !!(mapped.entity_serving_size || mapped.entity_mode || mapped.entity_feeding_source || mapped.entity_feed);
    return (hasSchedule && hasControl) || /feeder|petfeeder/.test(name);
  }).sort(function(a, b) { return feederDeviceLabel(a).localeCompare(feederDeviceLabel(b)); });
}

export function isConfidentFeeder(deviceId, entities) {
  var mapped = mapFeederEntities(deviceId, entities);
  var hasFeed = !!(mapped.entity_feeding_source || mapped.entity_feeding_size || mapped.entity_feed);
  return !!(mapped.entity_serving_size && hasFeed && (mapped.entity_schedule || mapped.entity_feed));
}

export function feederDeviceLabel(device, fallbackName) {
  var name = device.name_by_user || device.name || device.model || fallbackName || 'Unnamed feeder';
  var details = [device.manufacturer, device.model].filter(Boolean).join(' ');
  return details && !name.toLowerCase().includes(details.toLowerCase())
    ? name + ' · ' + details
    : name;
}

/** Z2M publishes each device below zigbee2mqtt/<friendly_name>/set. */
export function feederMqttTopic(device) {
  var identifiers = (device && device.identifiers) || [];
  if (identifiers.some(function(identifier) { return Array.isArray(identifier) && identifier[0] === 'zha'; })) return '';
  var friendlyName = device && device.name;
  return friendlyName ? 'zigbee2mqtt/' + friendlyName + '/set' : '';
}
