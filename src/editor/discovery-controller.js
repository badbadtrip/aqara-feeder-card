import { FEEDER_CONFIG_KEYS, FEEDER_ENTITY_KEYS, deviceIntegration, findFeederDevices, feederDeviceLabel, feederMqttTopic, isConfidentFeeder, mapFeederEntities, mapZhaSchedule } from './device-discovery.js';

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    var result = {};
    Object.keys(value).sort().forEach(function(key) { result[key] = canonical(value[key]); });
    return result;
  }
  return value;
}

function valuesEqual(a, b) {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
  }
  return false;
}

export class DeviceDiscovery {
  _loadDeviceRegistry() {
    if (!this._hass || this._deviceRegistryPromise || this._deviceRegistryLoaded) return;
    var hass = this._hass;
    this._deviceRegistryPromise = Promise.resolve().then(function() {
      return Promise.all([
        hass.callWS({ type: 'config/device_registry/list' }),
        hass.callWS({ type: 'config/entity_registry/list' }),
      ]);
    }).then(function(results) {
      if (!results.every(Array.isArray)) throw new Error(this._t('registry_bad_response'));
      this._entities = results[1];
      this._feederDevices = findFeederDevices(results[0], this._entities);
    }.bind(this)).catch(function(error) {
      this._deviceRegistryError = error || new Error(this._t('registry_read_error'));
    }.bind(this)).then(function() {
      this._deviceRegistryLoaded = true;
      this._populateDeviceSelects();
      this._maybeAutoSelectFeeder();
    }.bind(this));
  }
  _deviceValues(deviceId) {
    var device = this._feederDevices.find(function(item) { return item.id === deviceId; });
    if (!device) return {};
    var integration = deviceIntegration(device, this._entities) || 'zigbee2mqtt';
    var base = {
      integration: integration,
      topic: integration === 'zha' ? '' : feederMqttTopic(device),
      zha_schedule: integration === 'zha' ? mapZhaSchedule(deviceId, this._entities) : '',
    };
    return Object.assign(base, mapFeederEntities(deviceId, this._entities));
  }
  _populateDeviceSelects() {
    var selectedId = this._config.device_id || '';
    var options = this._feederDevices;
    var selected = options.some(function(device) { return device.id === selectedId; });
    var placeholder = this._t('disc_placeholder_choose');
    var status = this._t('disc_status_choose');
    var manual = this._t('disc_manual_suffix');
    if (!this._deviceRegistryLoaded) {
      placeholder = this._t('disc_placeholder_loading');
      status = this._t('disc_status_loading');
    } else if (this._deviceRegistryError) {
      placeholder = this._t('disc_placeholder_error');
      status = this._t('disc_status_error') + manual;
    } else if (!options.length) {
      placeholder = this._t('disc_placeholder_empty');
      status = this._t('disc_status_empty') + manual;
    } else if (selectedId && !selected) {
      status = this._t('disc_status_missing_saved');
    } else if (selected) {
      var values = this._deviceValues(selectedId);
      var integration = values.integration || this._config.integration || 'zigbee2mqtt';
      var keys = FEEDER_ENTITY_KEYS.filter(function(key) {
        return key !== (integration === 'zha' ? 'entity_schedule' : 'entity_feed');
      });
      var count = keys.filter(function(key) { return !!values[key]; }).length;
      status = this._t('disc_status_matched', { count: count, total: keys.length });
      if (count < keys.length) status += this._t('disc_status_incomplete');
      if (integration === 'zha') {
        if (!values.zha_schedule) status += this._t('disc_status_zha_schedule');
      } else {
        status += this._config.topic
          ? this._t('disc_status_verify_topic')
          : this._t('disc_status_missing_topic');
      }
      if (FEEDER_CONFIG_KEYS.some(function(key) {
        return this._config[key] && !valuesEqual(this._config[key], values[key] === undefined ? '' : values[key]);
      }, this)) {
        status += this._t('disc_status_mismatch');
      }
    }

    var self = this;
    this._shadow.querySelectorAll('.device-select').forEach(function(select) {
      select.innerHTML = '';
      function addOption(id, label) {
        var option = document.createElement('option');
        option.value = id;
        option.textContent = label;
        select.appendChild(option);
      }
      addOption('', placeholder);
      options.forEach(function(device) { addOption(device.id, feederDeviceLabel(device, self._t('unnamed_feeder'))); });
      if (selectedId && !selected) addOption(selectedId, self._t('disc_saved_feeder'));
      select.value = selectedId;
      select.disabled = !options.length && !selectedId;
    });
    this._shadow.querySelectorAll('.device-status').forEach(function(element) {
      element.textContent = status;
    });
  }
  _maybeAutoSelectFeeder() {
    if (!this._hasConfig || this._skipAutoSelect || this._config.device_id || this._feederDevices.length !== 1) return;
    if (!FEEDER_CONFIG_KEYS.every(function(key) { return this._config[key] === ''; }, this)) return;
    var device = this._feederDevices[0];
    var integration = deviceIntegration(device, this._entities);
    if ((integration === 'zha' || feederMqttTopic(device)) && isConfidentFeeder(device.id, this._entities)) {
      this._selectFeederDevice(device.id);
    }
  }
  _selectFeederDevice(deviceId) {
    var current = this._config;
    var previousId = current.device_id || '';
    if (deviceId === previousId) return;

    var previous = this._deviceValues(previousId);
    var values = this._deviceValues(deviceId);
    if (deviceId && FEEDER_CONFIG_KEYS.some(function(key) {
      var value = current[key];
      var hasOverride = value || (value === '' && (previous[key] || this._editedFeederFields.has(key)));
      return hasOverride && !valuesEqual(value, previous[key]) &&
        !valuesEqual(value, values[key] === undefined ? '' : values[key]);
    }, this)) {
      this._shadow.querySelectorAll('.device-select').forEach(function(select) {
        select.value = previousId;
      });
      var device = this._feederDevices.find(function(item) { return item.id === deviceId; });
      var message = this._t('disc_confirm_replace', { name: feederDeviceLabel(device, this._t('unnamed_feeder')) });
      if (!window.confirm(message)) return;
    }

    var next = Object.assign({}, current);
    if (deviceId) {
      next.device_id = deviceId;
      FEEDER_CONFIG_KEYS.forEach(function(key) { next[key] = values[key] || ''; });
      this._editedFeederFields.clear();
    } else {
      delete next.device_id;
      FEEDER_CONFIG_KEYS.forEach(function(key) {
        if (previous[key] && valuesEqual(current[key], previous[key])) next[key] = '';
      });
    }
    this._skipAutoSelect = true;
    this._config = next;
    this._render();
    this._fire(next);
  }
}
