function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TOGGLE_DOMAINS = ['switch', 'light', 'input_boolean', 'fan', 'humidifier'];
const ACTION_DOMAINS = ['button', 'input_button', 'script', 'scene'];

/** Optional user-configured extra entity chips rendered below the active tab. */
export class ExtraEntities {
  _extraEntities() {
    var list = this._config && this._config.extra_entities;
    if (!Array.isArray(list)) return [];
    return list.map(function(item) {
      if (typeof item === 'string') return { entity: item.trim(), name: '', icon: '' };
      if (item && typeof item === 'object' && item.entity) {
        return {
          entity: String(item.entity).trim(),
          name: item.name ? String(item.name) : '',
          icon: item.icon ? String(item.icon).trim() : '',
        };
      }
      return null;
    }).filter(function(item) { return item && item.entity; });
  }
  _extraAction(entityId) {
    var domain = entityId.split('.')[0];
    if (TOGGLE_DOMAINS.indexOf(domain) !== -1) return { domain: 'homeassistant', service: 'toggle' };
    if (domain === 'button' || domain === 'input_button') return { domain: domain, service: 'press' };
    if (domain === 'script') return { domain: 'script', service: 'turn_on' };
    if (domain === 'scene') return { domain: 'scene', service: 'turn_on' };
    return null;
  }
  _renderExtraIcon(slot, item, stObj) {
    if (item.icon) {
      if (item.icon.indexOf(':') !== -1) {
        var haIcon = document.createElement('ha-icon');
        haIcon.setAttribute('icon', item.icon);
        slot.appendChild(haIcon);
      } else {
        slot.textContent = item.icon;
      }
      return;
    }
    var hasStateIcon = typeof customElements !== 'undefined' && customElements.get('ha-state-icon');
    if (stObj && hasStateIcon) {
      var stateIcon = document.createElement('ha-state-icon');
      stateIcon.hass = this._hass;
      stateIcon.stateObj = stObj;
      slot.appendChild(stateIcon);
      return;
    }
    var attrIcon = stObj && stObj.attributes && stObj.attributes.icon;
    if (attrIcon && typeof customElements !== 'undefined' && customElements.get('ha-icon')) {
      var fallbackIcon = document.createElement('ha-icon');
      fallbackIcon.setAttribute('icon', attrIcon);
      slot.appendChild(fallbackIcon);
      return;
    }
    var dot = document.createElement('span');
    dot.className = 'extra-dot';
    dot.setAttribute('aria-hidden', 'true');
    slot.appendChild(dot);
  }
  _renderExtra() {
    var container = this._shadow.querySelector('#extra-row');
    var content = this._shadow.querySelector('.content');
    if (!container) return;
    var items = this._extraEntities();
    if (content) content.classList.toggle('has-extra', items.length > 0);
    if (!items.length) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }
    container.style.display = '';
    var self = this;
    var html = '<div class="extra-list">';
    items.forEach(function(item, idx) {
      var stObj = self._hass && self._hass.states ? self._hass.states[item.entity] : null;
      var rawState = stObj ? stObj.state : 'unavailable';
      var domain = item.entity.split('.')[0];
      var action = self._extraAction(item.entity);
      var isToggle = TOGGLE_DOMAINS.indexOf(domain) !== -1;
      var isAction = ACTION_DOMAINS.indexOf(domain) !== -1;
      var isOn = rawState === 'on';
      var label = item.name || (stObj && stObj.attributes && stObj.attributes.friendly_name) || item.entity;
      var stateText = '';
      if (rawState === 'unavailable' || rawState === 'unknown') {
        stateText = self._displayState(rawState);
      } else if (isToggle || domain === 'binary_sensor') {
        stateText = isOn ? self._t('extra_on') : self._t('extra_off');
      } else if (!isAction) {
        var unit = stObj && stObj.attributes && stObj.attributes.unit_of_measurement;
        stateText = unit ? rawState + ' ' + unit : rawState;
      }
      var tag = action ? 'button' : 'div';
      var classes = ['extra-chip'];
      if (isOn) classes.push('is-on');
      else if (isAction) classes.push('is-action');
      html +=
        '<' + tag + (action ? ' type="button"' : '') + ' data-extra-idx="' + idx + '" class="' + classes.join(' ') + '">' +
          '<span class="extra-icon" aria-hidden="true"></span>' +
          '<span class="extra-name">' + esc(label) + '</span>' +
          (stateText ? '<span class="extra-state">' + esc(stateText) + '</span>' : '') +
        '</' + tag + '>';
    });
    html += '</div>';
    container.innerHTML = html;
    container.querySelectorAll('.extra-chip').forEach(function(chip) {
      var idx = parseInt(chip.dataset.extraIdx, 10);
      var item = items[idx];
      if (!item) return;
      var stObj = self._hass && self._hass.states ? self._hass.states[item.entity] : null;
      var iconSlot = chip.querySelector('.extra-icon');
      if (iconSlot) self._renderExtraIcon(iconSlot, item, stObj);
      if (chip.tagName === 'BUTTON') {
        chip.addEventListener('click', function() {
          if (!self._hass) return;
          var action = self._extraAction(item.entity);
          if (!action) return;
          self._vibrate(12);
          self._hass.callService(action.domain, action.service, { entity_id: item.entity });
        });
      }
    });
  }
}
