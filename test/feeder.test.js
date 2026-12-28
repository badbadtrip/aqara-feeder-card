import assert from 'node:assert/strict';
import test from 'node:test';

// Minimal DOM double for the nodes the editor creates directly.
class Element extends EventTarget {
  children = [];
  attributes = {};
  dataset = {};
  className = '';
  style = {};

  constructor(tag = '') {
    super();
    this.tag = tag;
  }
  attachShadow() { return new Element(); }
  set innerHTML(value) {
    this.html = value;
    this.children = [];
  }
  get innerHTML() { return this.html; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  appendChild(child) { if (child) this.children.push(child); }
  querySelectorAll(selector) {
    return this.children.flatMap(child => {
      const matches = selector.startsWith('.') ? child.className.split(' ').includes(selector.slice(1))
        : selector.startsWith('#') ? child.id === selector.slice(1)
        : child.tag === selector;
      return [...(matches ? [child] : []), ...child.querySelectorAll(selector)];
    });
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
}

globalThis.HTMLElement = Element;
globalThis.document = { createElement: tag => new Element(tag) };
globalThis.window = { confirm: () => assert.fail('Unexpected device replacement prompt') };
const { AqaraFeederCard } = await import('../src/card/card.js');
const { AqaraFeederCardEditor } = await import('../src/editor/editor.js');
const { mapFeederEntities } = await import('../src/editor/device-discovery.js');

const first = { id: 'a', name: 'Kitchen feeder', name_by_user: 'Кухня', model: 'C1' };
const second = { id: 'b', name: 'Hall feeder', model: 'C1' };

function rows(device) {
  const prefix = device.id;
  return [
    ['sensor', 'schedule', 'Schedule'],
    ['sensor', 'portions_per_day', 'Portions per day'],
    ['sensor', 'weight_per_day', 'Weight per day'],
    ['sensor', 'feeding_source', 'Feeding source'],
    ['sensor', 'feeding_size', 'Feeding size'],
    ['number', 'portion_weight', 'Portion weight'],
    ['number', 'serving_size', 'Serving size'],
    ['select', 'mode', 'Mode'],
    ['switch', 'child_lock', 'Child lock'],
    ['switch', 'led_indicator', 'LED indicator'],
    ['binary_sensor', 'error', 'Error'],
    ['update', 'device', 'Firmware update'],
  ].map(([domain, suffix, original_name]) => ({
    device_id: device.id,
    platform: 'mqtt',
    entity_id: `${domain}.${prefix}_${suffix}`,
    original_name,
  }));
}

async function setup(config, devices, entities, failure = false) {
  const editor = new AqaraFeederCardEditor();
  const configs = [];
  const requests = [];
  editor.addEventListener('config-changed', event => configs.push(event.detail.config));
  editor.setConfig(config);
  editor.hass = {
    states: Object.fromEntries(entities.map(row => [row.entity_id, { state: '0' }])),
    async callWS(request) {
      requests.push(request.type);
      if (failure) throw new Error('registry denied');
      return request.type === 'config/device_registry/list' ? devices : entities;
    },
  };
  await editor._deviceRegistryPromise;
  const status = () => editor._shadow.querySelector('.device-status').textContent;
  function select(id) {
    const select = editor._shadow.querySelector('.device-select');
    select.value = id;
    select.dispatchEvent(new Event('change'));
  }
  return { editor, configs, requests, status, select };
}

test('fresh config selects one confident feeder and uses the registry name for MQTT', async () => {
  const stub = AqaraFeederCard.getStubConfig();
  const { editor, configs, requests, status } = await setup(stub, [first], rows(first));
  assert.deepEqual(requests, ['config/device_registry/list', 'config/entity_registry/list']);
  assert.equal(configs.length, 1);
  assert.equal(configs[0].device_id, first.id);
  assert.equal(configs[0].integration, 'zigbee2mqtt');
  assert.equal(configs[0].topic, 'zigbee2mqtt/Kitchen feeder/set');
  assert.equal(configs[0].entity_feed, '');
  assert.equal(configs[0].entity_schedule, 'sensor.a_schedule');
  assert.equal(configs[0].entity_update, 'update.a_device');
  assert.equal(configs[0].entity_food_level, '');
  assert.equal(editor._shadow.querySelector('.device-select').children[1].textContent, 'Кухня · C1');
  assert.match(status(), /12 of 12/);
  const scheduleStatus = editor._shadow.querySelectorAll('.field-status')
    .find(status => status.dataset.entityKey === 'entity_schedule');
  assert.equal(scheduleStatus.textContent, 'OK');
  editor.hass = { states: { 'sensor.a_schedule': { state: 'unavailable' } } };
  assert.equal(scheduleStatus.textContent, 'Unavailable');
});

test('legacy Kitchen config stays intact until the Hall selection is confirmed', async t => {
  const kitchen = { ...first, name: 'Kitchen' };
  const hall = { ...second, name: 'Hall' };
  const saved = { topic: 'zigbee2mqtt/Kitchen/set', title: 'Feeder', label_feed: 'Feed now', mqtt_retain: true };
  const hallRows = rows(hall).map(row => ({ ...row, entity_id: row.entity_id.replace('.b_', '.hall_') }));
  const { editor, configs, select } = await setup(saved, [kitchen, hall], [...rows(kitchen), ...hallRows]);
  const selectedId = () => editor._shadow.querySelector('.device-select').value;
  let accepted = false;
  const confirm = t.mock.method(window, 'confirm', message => {
    assert.match(message, /Hall.*connection settings and entities/s);
    assert.deepEqual(editor._config, saved);
    assert.deepEqual(configs, []);
    assert.equal(selectedId(), '');
    return accepted;
  });

  select(hall.id);
  assert.equal(confirm.mock.callCount(), 1);
  assert.deepEqual(editor._config, saved);
  assert.deepEqual(configs, []);
  assert.equal(selectedId(), '');

  accepted = true;
  select(hall.id);
  assert.equal(confirm.mock.callCount(), 2);
  assert.equal(selectedId(), hall.id);
  assert.deepEqual(configs, [{
    ...saved,
    ...mapFeederEntities(hall.id, hallRows),
    device_id: hall.id,
    integration: 'zigbee2mqtt',
    topic: 'zigbee2mqtt/Hall/set',
    zha_schedule: '',
    entity_feed: '',
  }]);
  assert.equal(configs[0].entity_serving_size, 'number.hall_serving_size');
  assert.deepEqual(editor._config, configs[0]);
});

test('switching confirms replacement of manual fields and keeps them editable', async t => {
  const { editor, configs, select, status } = await setup(
    AqaraFeederCard.getStubConfig(), [first, second],
    [...rows(first), ...rows(second).filter(row => row.original_name !== 'Firmware update')]
  );
  assert.equal(configs.length, 0);
  select(first.id);
  assert.equal(configs.at(-1).topic, 'zigbee2mqtt/Kitchen feeder/set');

  const topic = editor._shadow.querySelector('#field-general-topic');
  topic.value = 'my-bridge/feeder/set';
  topic.dispatchEvent(new Event('change'));
  const schedule = editor._shadow.querySelectorAll('ha-entity-picker')
    .find(picker => picker.attributes.label === 'Schedule');
  schedule.dispatchEvent(new CustomEvent('value-changed', { detail: { value: 'sensor.manual_schedule' } }));
  const manualConfig = configs.at(-1);
  const manualCount = configs.length;
  assert.match(status(), /Some fields were edited manually/);

  select(first.id);
  assert.equal(configs.length, manualCount);
  assert.deepEqual(editor._config, manualConfig);

  const confirm = t.mock.method(window, 'confirm', () => false);
  select(second.id);
  assert.equal(confirm.mock.callCount(), 1);
  assert.equal(configs.length, manualCount);
  assert.deepEqual(editor._config, manualConfig);
  assert.equal(editor._shadow.querySelector('.device-select').value, first.id);
  assert.equal(configs.at(-1).topic, 'my-bridge/feeder/set');
  assert.equal(configs.at(-1).entity_schedule, 'sensor.manual_schedule');

  topic.value = 'zigbee2mqtt/Kitchen feeder/set';
  topic.dispatchEvent(new Event('change'));
  confirm.mock.mockImplementationOnce(() => true);
  select(second.id);
  assert.equal(confirm.mock.callCount(), 2);
  assert.equal(configs.length, manualCount + 2);
  assert.equal(configs.at(-1).device_id, second.id);
  assert.equal(configs.at(-1).topic, 'zigbee2mqtt/Hall feeder/set');
  assert.equal(configs.at(-1).entity_schedule, 'sensor.b_schedule');
  assert.equal(configs.at(-1).entity_serving_size, 'number.b_serving_size');
  assert.equal(configs.at(-1).entity_update, '');
  assert.match(status(), /11 of 12.*Entities/);
  assert.doesNotMatch(status(), /Some fields were edited manually/);

  select('');
  assert.equal(configs.at(-1).device_id, undefined);
  assert.equal(configs.at(-1).entity_serving_size, '');
  assert.equal(configs.at(-1).topic, '');
  assert.equal(configs.at(-1).entity_schedule, '');
  select(first.id);
  assert.equal(configs.at(-1).entity_serving_size, 'number.a_serving_size');
  assert.equal(configs.at(-1).entity_update, 'update.a_device');
  select(second.id);
  assert.equal(configs.at(-1).device_id, second.id);
  assert.equal(confirm.mock.callCount(), 2);

  const hallTopic = editor._shadow.querySelector('#field-general-topic');
  hallTopic.value = 'my-bridge/hall/set';
  hallTopic.dispatchEvent(new Event('change'));
  const customTopicConfig = configs.at(-1);
  select(first.id);
  assert.equal(confirm.mock.callCount(), 3);
  assert.equal(configs.at(-1), customTopicConfig);
  assert.equal(editor._shadow.querySelector('.device-select').value, second.id);
  select('');
  assert.equal(configs.at(-1).device_id, undefined);
  assert.equal(configs.at(-1).topic, 'my-bridge/hall/set');
  assert.equal(configs.at(-1).entity_serving_size, '');
});

test('first feeder selection confirms replacement of a manually cleared legacy topic', async t => {
  const { editor, configs, select } = await setup(
    { type: 'custom:aqara-feeder-card', topic: 'zigbee2mqtt/Kitchen feeder/set' },
    [first, second], [...rows(first), ...rows(second)]
  );
  const topic = editor._shadow.querySelector('#field-general-topic');
  topic.value = '';
  topic.dispatchEvent(new Event('change'));
  const clearedConfig = configs.at(-1);
  const eventCount = configs.length;
  const confirm = t.mock.method(window, 'confirm', () => false);

  select(second.id);
  assert.equal(confirm.mock.callCount(), 1);
  assert.equal(configs.length, eventCount);
  assert.equal(editor._config, clearedConfig);
  assert.equal(editor._shadow.querySelector('.device-select').value, '');

  confirm.mock.mockImplementation(() => true);
  select(second.id);
  assert.equal(confirm.mock.callCount(), 2);
  assert.equal(configs.length, eventCount + 1);
  assert.equal(configs.at(-1).topic, 'zigbee2mqtt/Hall feeder/set');
  assert.equal(configs.at(-1).entity_serving_size, 'number.b_serving_size');
});

test('switching feeders confirms replacement of a manually cleared MQTT topic', async t => {
  const hallRows = rows(second);
  const { editor, configs, select } = await setup(
    AqaraFeederCard.getStubConfig(), [first, second], [...rows(first), ...hallRows]
  );
  select(first.id);
  const topic = editor._shadow.querySelector('#field-general-topic');
  topic.value = '';
  topic.dispatchEvent(new Event('change'));
  const clearedConfig = configs.at(-1);
  const eventCount = configs.length;
  const selectedId = () => editor._shadow.querySelector('.device-select').value;
  let accepted = false;
  const confirm = t.mock.method(window, 'confirm', message => {
    assert.match(message, /Hall feeder.*connection settings/s);
    assert.equal(editor._config, clearedConfig);
    assert.equal(configs.length, eventCount);
    assert.equal(selectedId(), first.id);
    return accepted;
  });
  assert.equal(clearedConfig.topic, '');

  select(first.id);
  assert.equal(confirm.mock.callCount(), 0);
  assert.equal(configs.length, eventCount);

  select(second.id);
  assert.equal(confirm.mock.callCount(), 1);
  assert.equal(editor._config, clearedConfig);
  assert.equal(configs.length, eventCount);
  assert.equal(selectedId(), first.id);

  accepted = true;
  select(second.id);
  assert.equal(confirm.mock.callCount(), 2);
  assert.equal(selectedId(), second.id);
  assert.deepEqual(configs.slice(eventCount), [{
    ...clearedConfig,
    ...mapFeederEntities(second.id, hallRows),
    device_id: second.id,
    topic: 'zigbee2mqtt/Hall feeder/set',
  }]);
  assert.deepEqual(editor._config, configs.at(-1));
});

test('saved configs do not get rewritten by discovery', async () => {
  for (const saved of [
    { title: 'Feeder', label_feed: 'Feed now', mqtt_retain: true },
    { topic: 'zigbee2mqtt/Feeder/set', entity_schedule: 'sensor.feeder_schedule', entity_led: 'switch.custom_led' },
    { device_id: first.id, topic: 'my-bridge/kitchen/set', entity_schedule: 'sensor.custom_schedule' },
    { device_id: 'removed', entity_schedule: 'sensor.custom_schedule' },
  ]) {
    const { editor, configs } = await setup(saved, [first], rows(first));
    assert.deepEqual(configs, []);
    assert.deepEqual(editor._config, saved);
  }
});

test('weak match, empty list and registry failure have distinct guidance', async () => {
  const stub = AqaraFeederCard.getStubConfig();
  const partial = await setup(stub, [first], rows(first).slice(0, 1));
  assert.equal(partial.configs.length, 0);
  partial.select(first.id);
  assert.equal(partial.configs.at(-1).entity_serving_size, '');
  assert.match(partial.status(), /1 of 12.*Entities/);

  const empty = await setup(stub, [], []);
  assert.match(empty.status(), /No Zigbee2MQTT or ZHA feeders found.*manually/);
  const failed = await setup(stub, [], [], true);
  assert.match(failed.status(), /Could not load HA devices.*manually/);
  for (const { editor, configs } of [empty, failed]) {
    assert.equal(editor._shadow.querySelector('.device-select').disabled, true);
    const topic = editor._shadow.querySelector('#field-general-topic');
    assert.equal(topic.value, '');
    topic.value = 'manual/base/set';
    topic.dispatchEvent(new Event('change'));
    assert.equal(configs.at(-1).topic, 'manual/base/set');
  }
});

test('mapping ignores disabled, foreign and non-MQTT entities', () => {
  const source = rows(first)[0];
  assert.deepEqual(mapFeederEntities(first.id, [
    { ...source, device_id: second.id },
    { ...source, disabled_by: 'user' },
    { ...source, platform: 'template' },
    { ...source, entity_id: 'sensor.a_schedule_pretty' },
    { ...source, entity_id: 'sensor.a_schedule_pretty_2' },
    { ...source, entity_id: 'sensor.a_schedule_battery', original_name: 'Battery' },
    source,
  ]), { entity_schedule: 'sensor.a_schedule' });
  assert.deepEqual(mapFeederEntities(first.id, [
    { ...source, entity_id: 'sensor.a_schedule_2', original_name: 'Расписание' },
    { ...rows(first)[6], entity_id: 'number.a_serving_size_3', original_name: 'Размер выдачи' },
  ]), { entity_schedule: 'sensor.a_schedule_2', entity_serving_size: 'number.a_serving_size_3' });
});

test('the selected feeder uses its enabled MQTT update.feeder entity', async () => {
  const update = { device_id: second.id, platform: 'mqtt', entity_id: 'update.feeder', name: 'Feeder' };
  const excluded = [
    { ...update, entity_id: 'update.feeder_2', disabled_by: 'user' },
    { ...update, entity_id: 'update.feeder_3', device_id: first.id },
    { ...update, entity_id: 'update.feeder_4', platform: 'template' },
    { ...update, entity_id: 'sensor.feeder' },
  ];
  assert.deepEqual(mapFeederEntities(second.id, excluded), {});
  const { configs, select } = await setup(AqaraFeederCard.getStubConfig(), [first, second], [
    ...rows(first), ...rows(second).filter(row => !row.entity_id.startsWith('update.')), ...excluded, update,
  ]);
  select(second.id);
  assert.equal(configs.at(-1).entity_update, 'update.feeder');
});

test('localized defaults preserve saved labels, service arguments and MQTT payload', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({ title: 'Feeder', label_feed: 'Feed now', mqtt_retain: true });
  assert.equal(card._config.title, 'Feeder');
  assert.equal(card._lbl('label_feed'), 'Feed now');
  assert.equal(card._lbl('label_settings'), 'Settings');
  assert.equal(card._displayState('unavailable'), 'Unavailable');
  assert.equal(card._formatCountdown(90), '1 min');
  assert.deepEqual(card._formatGrams(1500), { val: '1.5', unit: 'kg' });
  const calls = [];
  card._hass = {
    states: {
      'number.feeder_serving_size': { state: '2' },
      'sensor.feeder_schedule': { state: "[{'days':'everyday','hour':8,'minute':0,'size':3}]" },
    },
    async callService(...args) { calls.push(args); },
  };
  card._getSchedules();
  await card._feedNow(2);
  await card._sendSchedule();
  const expectedMqtt = payload => ['mqtt', 'publish', {
    topic: 'zigbee2mqtt/Feeder/set',
    retain: true,
    payload: JSON.stringify(payload),
  }];
  assert.deepEqual(calls, [
    ['number', 'set_value', { entity_id: 'number.feeder_serving_size', value: 2 }],
    expectedMqtt({ feed: 'START' }),
    expectedMqtt({ schedule: [{ days: 'everyday', hour: 8, minute: 0, size: 3 }] }),
  ]);
  assert.equal(card._lastFeedSize, 2);
  assert.ok(card._lastSent > 0);
  assert.equal(card._pending, false);
});

test('blank MQTT topic blocks feeding and schedule calls before any service runs', async () => {
  const card = new AqaraFeederCard();
  const calls = [];
  card._hass = {
    states: { 'number.feeder_serving_size': { state: '2' } },
    async callService(...args) { calls.push(args); },
  };
  card._schedules = [{ hour: 8, minute: 0, size: 3 }];
  card._pending = true;
  const messages = [];
  card._showSnackbar = message => messages.push(message);
  for (const topic of ['', '  ']) {
    card._config = { ...AqaraFeederCard.getStubConfig(), topic, entity_serving_size: 'number.feeder_serving_size' };
    for (const action of [() => card._feedNow(2), () => card._sendSchedule()]) {
      await assert.rejects(async () => action(), error => {
        card._showMqttError(error, 'Ошибка');
        return true;
      });
    }
  }
  assert.equal(messages.length, 4);
  messages.forEach(message => assert.match(message, /Specify the MQTT command topic/));
  assert.deepEqual(calls, []);
  assert.equal(card._lastFeedSize, null);
  assert.equal(card._lastSent, null);
  assert.equal(card._pending, true);
});

test('MQTT rejection leaves feeding and schedule success state untouched', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({ topic: 'test/custom/set' });
  card._schedules = [{ hour: 8, minute: 0, size: 3 }];
  card._pending = true;
  const failure = new Error('publish denied');
  const calls = [];
  card._hass = {
    states: {},
    async callService(...args) {
      calls.push(args);
      if (args[0] === 'mqtt') throw failure;
    },
  };
  for (const states of [{}, { 'number.feeder_serving_size': { state: '2' } }]) {
    card._hass.states = states;
    await assert.rejects(card._feedNow(2), error => error === failure);
  }
  await assert.rejects(card._sendSchedule(), error => error === failure);
  assert.deepEqual(calls.map(([domain]) => domain), ['mqtt', 'number', 'mqtt', 'mqtt']);
  assert.equal(card._lastFeedSize, null);
  assert.equal(card._lastSent, null);
  assert.equal(card._pending, true);
});

test('language defaults to en regardless of hass.language and supports ru and auto switching', async () => {
  const card = new AqaraFeederCard();
  card._hass = { language: 'ru', selectedLanguage: 'ru', states: {} };
  card.setConfig({ title: 'My Feeder', label_feed: 'Custom Feed' });
  assert.equal(card._lang(), 'en');
  assert.equal(card._lbl('label_schedule'), 'Schedule');
  assert.equal(card._lbl('label_feed'), 'Custom Feed');
  assert.equal(card._displayState('unavailable'), 'Unavailable');
  assert.deepEqual(card._formatGrams(1500), { val: '1.5', unit: 'kg' });

  card.setConfig({ title: 'My Feeder', label_feed: 'Custom Feed', label_schedule: 'Schedule', label_per_portion: 'Per portion', language: 'ru' });
  assert.equal(card._lang(), 'ru');
  assert.equal(card._lbl('label_schedule'), 'Расписание');
  assert.equal(card._lbl('label_per_portion'), 'Вес порции');
  assert.equal(card._lbl('label_feed'), 'Custom Feed');
  assert.equal(card._displayState('unavailable'), 'Недоступно');
  assert.equal(card._formatCountdown(90), '1 мин');
  assert.deepEqual(card._formatGrams(1500), { val: '1,5', unit: 'кг' });

  card.setConfig({ language: 'auto' });
  assert.equal(card._lang(), 'ru');
  card._hass = { language: 'de', states: {} };
  assert.equal(card._lang(), 'en');

  const { editor, configs } = await setup({}, [first], rows(first));
  const langSelect = editor._shadow.querySelector('#field-general-language');
  assert.equal(langSelect.value, 'en');
  langSelect.value = 'ru';
  langSelect.dispatchEvent(new Event('change'));
  assert.equal(configs.at(-1).language, 'ru');
  assert.equal(editor._lang(), 'ru');
  assert.equal(editor._shadow.querySelector('.field-label').textContent, 'Язык');
});

const zhaIeee = '54:ef:44:10:01:93:67:18';
const zhaFeeder = {
  id: 'zha-feeder',
  name: 'Aqara aqara.feeder.acn001',
  name_by_user: 'Aqara Pet Feeder',
  model: 'aqara.feeder.acn001',
  manufacturer: 'Aqara',
  identifiers: [['zha', zhaIeee]],
};

function zhaRows(device = zhaFeeder) {
  const specs = [
    ['sensor', 'last_feeding_source', 'Last feeding source', 'last_feeding_source', `${zhaIeee}-1-64704-last_feeding_source`],
    ['sensor', 'last_feeding_size', 'Last feeding size', 'last_feeding_size', `${zhaIeee}-1-64704-last_feeding_size`],
    ['sensor', 'portions_dispensed_today', 'Portions dispensed today', 'portions_dispensed_today', `${zhaIeee}-1-64704-portions_dispensed`],
    ['sensor', 'weight_dispensed_today', 'Weight dispensed today', 'weight_dispensed_today', `${zhaIeee}-1-64704-weight_dispensed`],
    ['switch', 'led_indicator', 'LED indicator', 'led_indicator', `${zhaIeee}-1-64704-disable_led_indicator`],
    ['switch', 'child_lock', 'Child lock', 'child_lock', `${zhaIeee}-1-64704-child_lock`],
    ['select', 'mode', 'Mode', 'feeding_mode', `${zhaIeee}-1-64704-feeding_mode`],
    ['number', 'serving_to_dispense', 'Serving to dispense', 'serving_size', `${zhaIeee}-1-64704-serving_size`],
    ['number', 'portion_weight', 'Portion weight', 'portion_weight', `${zhaIeee}-1-64704-portion_weight`],
    ['binary_sensor', 'problem', 'Problem', null, `${zhaIeee}-1-64704-error_detected`],
    ['button', 'feed', 'Feed', 'feed', `${zhaIeee}-1-64704-feeding`],
    ['update', 'firmware', 'Firmware', null, `${zhaIeee}-1-25-firmware_update`],
    ['button', 'identify', 'Identify', null, `${zhaIeee}-1-3`],
  ];
  for (let slot = 1; slot <= 4; slot++) {
    for (const [domain, field] of [
      ['switch', 'enabled'],
      ['select', 'days'],
      ['number', 'hour'],
      ['number', 'minute'],
      ['number', 'portions'],
    ]) {
      specs.push([
        domain,
        `meal_${slot}_${field}`,
        `Meal ${slot} ${field}`,
        `meal_${field}`,
        `${zhaIeee}-1-meal_${slot}_${field}`,
      ]);
    }
  }
  specs.push(['button', 'apply_schedule', 'Apply schedule', 'apply_schedule', `${zhaIeee}-1-apply_schedule`]);
  specs.push(['sensor', 'schedule_status', 'Schedule status', 'schedule_status', `${zhaIeee}-1-schedule_status`]);
  return specs.map(([domain, suffix, original_name, translation_key, unique_id]) => ({
    device_id: device.id,
    platform: 'zha',
    entity_id: `${domain}.aqara_pet_feeder_${suffix}`,
    original_name,
    translation_key,
    unique_id,
  }));
}

function zhaScheduleConfig() {
  return {
    status: 'sensor.aqara_pet_feeder_schedule_status',
    apply: 'button.aqara_pet_feeder_apply_schedule',
    slots: [1, 2, 3, 4].map(slot => ({
      enabled: `switch.aqara_pet_feeder_meal_${slot}_enabled`,
      days: `select.aqara_pet_feeder_meal_${slot}_days`,
      hour: `number.aqara_pet_feeder_meal_${slot}_hour`,
      minute: `number.aqara_pet_feeder_meal_${slot}_minute`,
      portions: `number.aqara_pet_feeder_meal_${slot}_portions`,
    })),
  };
}

function zhaScheduleStates() {
  const daysOptions = ['Every day', 'Weekdays', 'Weekend', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Mon Wed Fri Sun', 'Tue Thu Sat', 'Custom'];
  const meals = [
    ['on', 0, 15, 2],
    ['on', 6, 15, 1],
    ['on', 12, 15, 2],
    ['off', 18, 15, 1],
  ];
  const states = {};
  meals.forEach(([enabled, hour, minute, portions], idx) => {
    const slot = idx + 1;
    states[`switch.aqara_pet_feeder_meal_${slot}_enabled`] = { state: enabled, attributes: {} };
    states[`number.aqara_pet_feeder_meal_${slot}_hour`] = { state: String(hour), attributes: {} };
    states[`number.aqara_pet_feeder_meal_${slot}_minute`] = { state: String(minute), attributes: {} };
    states[`number.aqara_pet_feeder_meal_${slot}_portions`] = { state: String(portions), attributes: {} };
    states[`select.aqara_pet_feeder_meal_${slot}_days`] = { state: 'Every day', attributes: { options: daysOptions } };
  });
  states['sensor.aqara_pet_feeder_schedule_status'] = { state: 'Synced', attributes: {} };
  states['button.aqara_pet_feeder_apply_schedule'] = { state: 'unknown', attributes: {} };
  return states;
}

test('fresh ZHA config selects one feeder using registry metadata and hides MQTT fields', async () => {
  const plugin = {
    id: 'plugin',
    name: 'Aqara Feeder Card',
    model: 'plugin',
    manufacturer: 'badbadtrip',
    entry_type: 'service',
    identifiers: [['marketplace', '1219195527']],
  };
  const stub = AqaraFeederCard.getStubConfig();
  const { editor, configs, status } = await setup(stub, [plugin, zhaFeeder], zhaRows());
  assert.equal(configs.length, 1);
  assert.equal(configs[0].device_id, zhaFeeder.id);
  assert.equal(configs[0].integration, 'zha');
  assert.equal(configs[0].topic, '');
  assert.equal(configs[0].entity_schedule, '');
  assert.equal(configs[0].entity_serving_size, 'number.aqara_pet_feeder_serving_to_dispense');
  assert.equal(configs[0].entity_portions_day, 'sensor.aqara_pet_feeder_portions_dispensed_today');
  assert.equal(configs[0].entity_weight_day, 'sensor.aqara_pet_feeder_weight_dispensed_today');
  assert.equal(configs[0].entity_error, 'binary_sensor.aqara_pet_feeder_problem');
  assert.equal(configs[0].entity_feed, 'button.aqara_pet_feeder_feed');
  assert.equal(configs[0].entity_update, 'update.aqara_pet_feeder_firmware');
  assert.equal(configs[0].entity_mode, 'select.aqara_pet_feeder_mode');
  assert.deepEqual(configs[0].zha_schedule, zhaScheduleConfig());
  assert.match(status(), /12 of 12/);
  assert.doesNotMatch(status(), /Schedule editing is not available for ZHA yet/);
  assert.equal(editor._shadow.querySelector('#field-general-topic'), undefined);
  const generalFields = editor._sections()[0].fields;
  assert.equal(generalFields.some(field => field.key === 'topic' || field.key === 'mqtt_retain'), false);
  assert.equal(editor._shadow.querySelector('#field-general-integration').value, 'zha');
});

test('ZHA without schedule entities still shows the unsupported notice', async () => {
  const rows = zhaRows().filter(row => !/meal_|apply_schedule|schedule_status/.test(row.entity_id));
  const { configs, status } = await setup(AqaraFeederCard.getStubConfig(), [zhaFeeder], rows);
  assert.equal(configs.length, 1);
  assert.equal(configs[0].zha_schedule, '');
  assert.match(status(), /Schedule editing is not available for ZHA yet/);
});

test('ZHA schedule reads enabled meal slots and applies all four slots through the quirk', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({
    integration: 'zha',
    zha_schedule: zhaScheduleConfig(),
    entity_serving_size: 'number.aqara_pet_feeder_serving_to_dispense',
    entity_feed: 'button.aqara_pet_feeder_feed',
  });
  const calls = [];
  card._hass = {
    states: zhaScheduleStates(),
    async callService(...args) { calls.push(args); },
  };
  assert.equal(card._scheduleSupported(), true);
  assert.equal(card._maxSchedules(), 4);
  assert.deepEqual(card._getSchedules(), [
    { hour: 0, minute: 15, size: 2, days: 'Every day' },
    { hour: 6, minute: 15, size: 1, days: 'Every day' },
    { hour: 12, minute: 15, size: 2, days: 'Every day' },
  ]);
  const container = document.createElement('div');
  card._renderScheduleTab(container);
  assert.match(container.innerHTML, /00:15/);
  assert.match(container.innerHTML, /06:15/);
  assert.match(container.innerHTML, /12:15/);
  assert.doesNotMatch(container.innerHTML, /Schedule editing unavailable/);
  card._schedules = [
    { hour: 1, minute: 2, size: 3, days: 'Weekdays' },
    { hour: 6, minute: 15, size: 1 },
  ];
  card._pending = true;
  await card._sendSchedule();
  const expected = [
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_1_hour', value: 1 }],
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_1_minute', value: 2 }],
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_1_portions', value: 3 }],
    ['select', 'select_option', { entity_id: 'select.aqara_pet_feeder_meal_1_days', option: 'Weekdays' }],
    ['switch', 'turn_on', { entity_id: 'switch.aqara_pet_feeder_meal_1_enabled' }],
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_2_hour', value: 6 }],
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_2_minute', value: 15 }],
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_meal_2_portions', value: 1 }],
    ['select', 'select_option', { entity_id: 'select.aqara_pet_feeder_meal_2_days', option: 'Every day' }],
    ['switch', 'turn_on', { entity_id: 'switch.aqara_pet_feeder_meal_2_enabled' }],
    ['switch', 'turn_off', { entity_id: 'switch.aqara_pet_feeder_meal_3_enabled' }],
    ['switch', 'turn_off', { entity_id: 'switch.aqara_pet_feeder_meal_4_enabled' }],
    ['button', 'press', { entity_id: 'button.aqara_pet_feeder_apply_schedule' }],
  ];
  assert.deepEqual(calls, expected);
  assert.equal(card._pending, false);
  assert.ok(card._lastSent > 0);
});

test('ZHA feeding presses the feed button and mode calls use the quirk option case', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({
    integration: 'zha',
    entity_serving_size: 'number.aqara_pet_feeder_serving_to_dispense',
    entity_feed: 'button.aqara_pet_feeder_feed',
    entity_mode: 'select.aqara_pet_feeder_mode',
    entity_feeding_source: 'sensor.aqara_pet_feeder_last_feeding_source',
    entity_schedule: '',
  });
  const calls = [];
  card._hass = {
    states: {
      'number.aqara_pet_feeder_serving_to_dispense': { state: '1', attributes: {} },
      'select.aqara_pet_feeder_mode': { state: 'Manual', attributes: { options: ['Manual', 'Schedule'] } },
      'sensor.aqara_pet_feeder_last_feeding_source': { state: 'HomeAssistant', attributes: {} },
    },
    async callService(...args) { calls.push(args); },
  };
  assert.equal(card._integration(), 'zha');
  assert.equal(card._modeState(), 'manual');
  assert.equal(card._sourceKey('HomeAssistant'), 'mode_remote');
  assert.equal(card._sourceKey('Feeder'), 'mode_manual');
  assert.equal(card._manualModeBanner().includes('mode-warn'), true);
  await card._feedNow(3);
  await card._setFeederMode('schedule');
  assert.deepEqual(calls, [
    ['number', 'set_value', { entity_id: 'number.aqara_pet_feeder_serving_to_dispense', value: 3 }],
    ['button', 'press', { entity_id: 'button.aqara_pet_feeder_feed' }],
    ['select', 'select_option', { entity_id: 'select.aqara_pet_feeder_mode', option: 'Schedule' }],
  ]);
  assert.equal(card._lastFeedSize, 3);
});

test('ZHA missing feed entity blocks feeding and schedule tab explains the quirk gap', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({
    integration: 'zha',
    entity_serving_size: 'number.aqara_pet_feeder_serving_to_dispense',
    entity_schedule: '',
  });
  const calls = [];
  const messages = [];
  card._hass = {
    states: { 'number.aqara_pet_feeder_serving_to_dispense': { state: '1', attributes: {} } },
    async callService(...args) { calls.push(args); },
  };
  card._showSnackbar = message => messages.push(message);
  await assert.rejects(() => card._feedNow(2), /Select the Feed button entity/);
  card._schedules = [{ hour: 8, minute: 0, size: 3 }];
  await assert.rejects(() => card._sendSchedule(), error => {
    card._showMqttError(error, 'fallback');
    return /Schedule editing is not supported for ZHA yet/.test(error.message);
  });
  assert.equal(card._scheduleSupported(), false);
  assert.deepEqual(calls, []);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /Schedule editing is not supported for ZHA yet/);
  const container = document.createElement('div');
  card._renderScheduleTab(container);
  assert.match(container.innerHTML, /Schedule editing unavailable/);
  assert.equal(card._isLoading, false);
});

test('existing ZHA config without zha_schedule derives meal slots from states', () => {
  const card = new AqaraFeederCard();
  card.setConfig({
    integration: 'zha',
    entity_mode: 'select.aqara_pet_feeder_mode',
    entity_serving_size: 'number.aqara_pet_feeder_serving_to_dispense',
    entity_feed: 'button.aqara_pet_feeder_feed',
    entity_portion_weight: 'number.aqara_pet_feeder_portion_weight',
    entity_feeding_source: 'sensor.aqara_pet_feeder_last_feeding_source',
  });
  card._hass = {
    states: {
      ...zhaScheduleStates(),
      'select.aqara_pet_feeder_mode': { state: 'Manual', attributes: { options: ['Manual', 'Schedule'] } },
      'number.aqara_pet_feeder_serving_to_dispense': { state: '1', attributes: {} },
      'button.aqara_pet_feeder_feed': { state: 'unknown', attributes: {} },
      'number.aqara_pet_feeder_portion_weight': { state: '7', attributes: {} },
      'sensor.aqara_pet_feeder_last_feeding_source': { state: 'HomeAssistant', attributes: {} },
    },
  };
  assert.equal(card._scheduleSupported(), true);
  assert.equal(card._maxSchedules(), 4);
  assert.deepEqual(card._getSchedules(), [
    { hour: 0, minute: 15, size: 2, days: 'Every day' },
    { hour: 6, minute: 15, size: 1, days: 'Every day' },
    { hour: 12, minute: 15, size: 2, days: 'Every day' },
  ]);
});

test('extra_entities normalizes strings/objects, maps actions, and edits via visual editor', async () => {
  const card = new AqaraFeederCard();
  card.setConfig({
    extra_entities: [
      'switch.warming_pad',
      { entity: 'button.treat_dispenser', name: 'Treat', icon: 'mdi:paw' },
      { entity: 'sensor.water_temp' },
    ],
  });
  assert.deepEqual(card._extraEntities(), [
    { entity: 'switch.warming_pad', name: '', icon: '' },
    { entity: 'button.treat_dispenser', name: 'Treat', icon: 'mdi:paw' },
    { entity: 'sensor.water_temp', name: '', icon: '' },
  ]);
  assert.deepEqual(card._extraAction('switch.warming_pad'), { domain: 'homeassistant', service: 'toggle' });
  assert.deepEqual(card._extraAction('button.treat_dispenser'), { domain: 'button', service: 'press' });
  assert.deepEqual(card._extraAction('script.feed_extra'), { domain: 'script', service: 'turn_on' });
  assert.equal(card._extraAction('sensor.water_temp'), null);

  const { editor, configs } = await setup({}, [first], rows(first));
  const addBtn = editor._shadow.querySelector('.extra-add-btn');
  addBtn.dispatchEvent(new Event('click'));
  const picker = editor._shadow.querySelector('.extra-editor-row').querySelector('ha-entity-picker');
  picker.dispatchEvent(new CustomEvent('value-changed', { detail: { value: 'switch.warming_pad' } }));
  assert.deepEqual(configs.at(-1).extra_entities, [{ entity: 'switch.warming_pad' }]);
});
