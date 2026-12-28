class MissingMqttTopicError extends Error {}
class MissingFeedEntityError extends Error {}
class ZhaScheduleUnsupportedError extends Error {}

/** Schedule state: reading the feeder schedule, local edits, MQTT publishing, feeding. */
export class ScheduleState {
  _integration() {
    return this._config.integration === 'zha' ? 'zha' : 'zigbee2mqtt';
  }
  _zhaSchedule() {
    var schedule = this._config.zha_schedule;
    if (schedule && typeof schedule === 'object' && schedule.status && schedule.apply && Array.isArray(schedule.slots)) {
      return schedule;
    }
    return this._deriveZhaSchedule();
  }
  _deriveZhaSchedule() {
    var states = (this._hass && this._hass.states) || {};
    var knownIds = ['entity_mode', 'entity_serving_size', 'entity_feed', 'entity_portion_weight', 'entity_feeding_source']
      .map(function(key) { return this._e(key); }, this)
      .filter(Boolean)
      .map(function(id) { return String(id).split('.')[1] || ''; });
    if (!knownIds.length) return null;
    var groups = {};
    Object.keys(states).forEach(function(entityId) {
      var match = entityId.match(/^[a-z_]+\.(.+)_(meal_(\d+)_(enabled|days|hour|minute|portions)|schedule_status|apply_schedule)$/);
      if (!match) return;
      var prefix = match[1];
      if (!knownIds.some(function(id) { return id.indexOf(prefix + '_') === 0; })) return;
      if (!groups[prefix]) groups[prefix] = { slots: {} };
      var group = groups[prefix];
      if (match[3]) {
        var number = parseInt(match[3], 10);
        if (!group.slots[number]) group.slots[number] = {};
        group.slots[number][match[4]] = entityId;
      } else if (match[2] === 'schedule_status') {
        group.status = entityId;
      } else if (match[2] === 'apply_schedule') {
        group.apply = entityId;
      }
    });
    var prefixes = Object.keys(groups);
    for (var i = 0; i < prefixes.length; i++) {
      var group = groups[prefixes[i]];
      var slots = Object.keys(group.slots).map(Number).sort(function(a, b) { return a - b; }).map(function(number) {
        var slot = group.slots[number];
        return ['enabled', 'days', 'hour', 'minute', 'portions'].every(function(field) { return !!slot[field]; }) ? slot : null;
      }).filter(Boolean);
      if (group.status && group.apply && slots.length) {
        return { status: group.status, apply: group.apply, slots: slots };
      }
    }
    return null;
  }
  _maxSchedules() {
    var configured = this._config.max_schedules || 6;
    var zha = this._integration() === 'zha' ? this._zhaSchedule() : null;
    return zha ? Math.min(configured, zha.slots.length) : configured;
  }
  _modeState() {
    var raw = this._state(this._e('entity_mode'), '');
    var mode = String(raw || '').toLowerCase();
    return (mode === 'manual' || mode === 'schedule') ? mode : raw;
  }
  _sourceKey(state) {
    var value = String(state || '').toLowerCase().replace(/[\s_-]/g, '');
    if (value === 'schedule') return 'mode_schedule';
    if (value === 'manual' || value === 'feeder') return 'mode_manual';
    if (value === 'remote' || value === 'homeassistant') return 'mode_remote';
    return null;
  }
  _setFeederMode(target) {
    var entity = this._e('entity_mode');
    if (!entity || !this._hass) return Promise.reject(new Error('missing mode entity'));
    var stateObj = this._hass.states && this._hass.states[entity];
    var options = stateObj && stateObj.attributes && stateObj.attributes.options;
    var option = target;
    if (Array.isArray(options)) {
      var match = options.find(function(item) { return String(item).toLowerCase() === target; });
      if (match !== undefined) option = match;
    }
    return this._hass.callService('select', 'select_option', { entity_id: entity, option: option });
  }
  _scheduleSupported() {
    if (this._integration() === 'zha') return !!this._zhaSchedule();
    return true;
  }
  _getZhaActualSchedules() {
    var schedule = this._zhaSchedule();
    if (!schedule) return [];
    var states = (this._hass && this._hass.states) || {};
    var list = [];
    schedule.slots.forEach(function(slot) {
      var enabled = states[slot.enabled];
      if (!enabled || enabled.state !== 'on') return;
      var hour = parseInt(this._state(slot.hour, ''), 10);
      var minute = parseInt(this._state(slot.minute, ''), 10);
      var size = parseInt(this._state(slot.portions, ''), 10);
      if (isNaN(hour) || isNaN(minute) || isNaN(size)) return;
      var daysState = states[slot.days];
      var days = daysState && daysState.state && daysState.state !== 'unknown' && daysState.state !== 'unavailable'
        ? daysState.state : 'Every day';
      list.push({ hour: hour, minute: minute, size: size, days: days });
    }, this);
    return list;
  }
  _getActualSchedule() {
    if (this._integration() === 'zha') return this._getZhaActualSchedules();
    var raw = this._state(this._e('entity_schedule'), '[]');
    try {
      var json = raw.replace(/'/g, '"').replace(/True/g, 'true').replace(/False/g, 'false');
      return JSON.parse(json);
    } catch(e) { return []; }
  }
  _copySchedules(actual) {
    return actual.map(function(a) {
      var item = { hour: a.hour, minute: a.minute, size: a.size };
      if (a.days !== undefined) item.days = a.days;
      return item;
    });
  }
  _getSchedules() {
    if (this._integration() === 'zha') {
      if (!this._zhaSchedule()) return null;
    } else {
      var raw = this._state(this._e('entity_schedule'), null);
      if (raw === null || raw === 'unavailable' || raw === 'unknown') {
        return null;
      }
    }
    if (this._schedules.length === 0 && !this._lastSent && !this._pending) {
      var actual = this._getActualSchedule();
      if (actual.length > 0) {
        this._schedules = this._copySchedules(actual);
      }
    }
    if (this._lastSent) {
      var actualSig = this._scheduleSignature(this._getActualSchedule());
      var localSig = this._scheduleSignature(this._schedules);
      if (actualSig === localSig) {
        this._lastSent = null;
        this._pending = false;
      }
    }
    return this._schedules;
  }
  _hasDivergence() {
    var actual = this._getActualSchedule();
    return this._scheduleSignature(actual) !== this._scheduleSignature(this._schedules);
  }
  _requireMqttTopic() {
    var topic = this._config.topic;
    if (typeof topic !== 'string' || !topic.trim()) {
      throw new MissingMqttTopicError(this._t('missing_topic_error'));
    }
    return topic;
  }
  _requireFeedEntity() {
    var entity = this._e('entity_feed');
    if (!entity) {
      throw new MissingFeedEntityError(this._t('missing_feed_error'));
    }
    return entity;
  }
  _showMqttError(error, message) {
    var isConfig = error instanceof MissingMqttTopicError ||
      error instanceof MissingFeedEntityError ||
      error instanceof ZhaScheduleUnsupportedError;
    this._showSnackbar(isConfig ? error.message : message);
  }
  _mqttPublish(payload) {
    var args = { topic: this._requireMqttTopic(), payload: JSON.stringify(payload) };
    if (this._config.mqtt_retain) args.retain = true;
    return this._hass.callService('mqtt', 'publish', args);
  }
  async _sendSchedule() {
    if (this._integration() === 'zha') {
      await this._sendZhaSchedule();
      return;
    }
    var schedules = this._schedules;
    if (!schedules || schedules.length === 0) return;
    var payload = {
      schedule: schedules.map(function(s) {
        return { days: 'everyday', hour: Math.round(s.hour), minute: Math.round(s.minute), size: Math.round(s.size) };
      })
    };
    var config = this._config;
    var signature = this._scheduleSignature(payload.schedule);
    await this._mqttPublish(payload);
    if (this._config === config && this._scheduleSignature(this._schedules) === signature) {
      this._lastSent = Date.now();
      this._pending = false;
    }
  }
  async _sendZhaSchedule() {
    var schedule = this._zhaSchedule();
    if (!schedule) throw new ZhaScheduleUnsupportedError(this._t('zha_schedule_error'));
    var meals = this._schedules || [];
    if (meals.length > schedule.slots.length) {
      throw new Error(this._t('send_schedule_error'));
    }
    var config = this._config;
    var signature = this._scheduleSignature(meals);
    for (var i = 0; i < schedule.slots.length; i++) {
      var slot = schedule.slots[i];
      var meal = meals[i];
      if (!meal) {
        await this._hass.callService('switch', 'turn_off', { entity_id: slot.enabled });
        continue;
      }
      await this._hass.callService('number', 'set_value', { entity_id: slot.hour, value: Math.round(meal.hour) });
      await this._hass.callService('number', 'set_value', { entity_id: slot.minute, value: Math.round(meal.minute) });
      await this._hass.callService('number', 'set_value', { entity_id: slot.portions, value: Math.round(meal.size) });
      var days = meal.days || 'Every day';
      var daysState = this._hass.states && this._hass.states[slot.days];
      var options = daysState && daysState.attributes && daysState.attributes.options;
      var option = days;
      if (Array.isArray(options)) {
        var matched = options.find(function(item) {
          return String(item).toLowerCase() === String(days).toLowerCase();
        });
        option = matched !== undefined ? matched : (options.indexOf('Every day') !== -1 ? 'Every day' : options[0]);
      }
      await this._hass.callService('select', 'select_option', { entity_id: slot.days, option: option });
      await this._hass.callService('switch', 'turn_on', { entity_id: slot.enabled });
    }
    await this._hass.callService('button', 'press', { entity_id: schedule.apply });
    if (this._config === config && this._scheduleSignature(this._schedules) === signature) {
      this._lastSent = Date.now();
      this._pending = false;
    }
  }
  async _feedNow(size) {
    var servingEntity = this._e('entity_serving_size');
    if (this._integration() === 'zha') {
      var feedEntity = this._requireFeedEntity();
      if (servingEntity && this._hass.states && this._hass.states[servingEntity]) {
        await this._hass.callService('number', 'set_value', { entity_id: servingEntity, value: size });
      }
      await this._hass.callService('button', 'press', { entity_id: feedEntity });
      this._lastFeedSize = size;
      return;
    }
    this._requireMqttTopic();
    if (servingEntity && this._hass.states && this._hass.states[servingEntity]) {
      await this._hass.callService('number', 'set_value', { entity_id: servingEntity, value: size });
    }
    await this._mqttPublish({ feed: 'START' });
    this._lastFeedSize = size;
  }
  _markPending() {
    this._pending = true;
    this._renderHeader();
  }
  _scheduleSignature(arr) {
    if (!arr) return '';
    var includeDays = this._integration() === 'zha';
    return arr.slice().sort(function(a, b) {
      return (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute);
    }).map(function(s) {
      var base = Math.round(s.hour) + ':' + Math.round(s.minute) + ':' + Math.round(s.size);
      return includeDays ? String(s.days || 'Every day') + ':' + base : base;
    }).join(',');
  }
  _computeNextFeeding() {
    var schedules = this._getSchedules();
    if (!schedules || schedules.length === 0) return null;
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var nowSec = now.getSeconds();
    var minDiff = Infinity;
    var next = null;
    schedules.forEach(function(s) {
      var sm = s.hour * 60 + s.minute;
      var diff = sm > nowMin ? sm - nowMin : sm + 1440 - nowMin;
      if (diff < minDiff) { minDiff = diff; next = s; }
    });
    if (!next) return null;
    var totalSec = minDiff * 60 - nowSec;
    if (totalSec < 0) totalSec += 86400;
    return { schedule: next, seconds: totalSec };
  }
}
