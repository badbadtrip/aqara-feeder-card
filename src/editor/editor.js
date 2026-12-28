import { editorSections } from './sections.js';
import { editorStyles } from './styles.js';
import { DeviceDiscovery } from './discovery-controller.js';
import { FEEDER_CONFIG_KEYS } from './device-discovery.js';
import { resolveLanguage, t } from '../i18n.js';

/** Visual config editor: <aqara-feeder-card-editor>. */
export class AqaraFeederCardEditor extends HTMLElement {
  constructor() {
    super();
    this._shadow = this.attachShadow({ mode: 'open' });
    this._config = {};
    this._hass = null;
    this._entities = [];
    this._feederDevices = [];
    this._deviceRegistryPromise = null;
    this._deviceRegistryLoaded = false;
    this._deviceRegistryError = null;
    this._hasConfig = false;
    this._skipAutoSelect = false;
    this._editedFeederFields = new Set();
    this._open = { general: true, colors: false, labels: false, entities: false, extra: false };
  }
  set hass(hass) {
    this._hass = hass;
    this._loadDeviceRegistry();
    this._shadow.querySelectorAll('ha-entity-picker').forEach(function(p) { p.hass = hass; });
    this._shadow.querySelectorAll('ha-icon-picker').forEach(function(p) { p.hass = hass; });
    this._refreshEntityStatuses();
  }
  setConfig(config) {
    this._hasConfig = true;
    this._config = Object.assign({}, config);
    this._render();
    this._maybeAutoSelectFeeder();
  }
  _cssColorToHex(color) {
    if (!color) return '#000000';
    color = color.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(color)) return color;
    if (/^#[0-9a-fA-F]{3}$/.test(color)) {
      var r = color[1]+color[1], g = color[2]+color[2], b = color[3]+color[3];
      return '#' + r + g + b;
    }
    var m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) {
      return '#' + [m[1],m[2],m[3]].map(function(v) {
        return ('0' + parseInt(v).toString(16)).slice(-2);
      }).join('');
    }
    return '#000000';
  }
  _fire(config) {
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: config }, bubbles: true, composed: true }));
  }
  _lang() {
    return resolveLanguage(this._config.language, this._hass);
  }
  _t(key, vars) {
    return t(this._lang(), key, vars);
  }
  _update(key, val) {
    var newCfg = Object.assign({}, this._config);
    var isFeederField = FEEDER_CONFIG_KEYS.includes(key);
    if (isFeederField) {
      this._skipAutoSelect = true;
      this._editedFeederFields.add(key);
      newCfg[key] = val || '';
    } else if (val === '' || val === null || val === undefined) {
      delete newCfg[key];
    } else {
      newCfg[key] = val;
    }
    this._config = newCfg;
    if (key === 'language' || key === 'integration') {
      this._render();
    } else {
      if (newCfg.device_id && isFeederField) this._populateDeviceSelects();
      this._refreshEntityStatuses();
    }
    this._fire(newCfg);
  }
  _sections() {
    return editorSections(this._lang(), this._config.integration === 'zha' ? 'zha' : 'zigbee2mqtt');
  }
  _entityStatus(value, optional) {
    if (!value) {
      return { kind: 'muted', label: optional ? this._t('status_optional') : this._t('status_unset') };
    }
    if (!this._hass || !this._hass.states) return { kind: 'muted', label: this._t('status_checking') };
    var state = this._hass.states[value];
    if (!state) return { kind: 'missing', label: this._t('status_missing') };
    if (state.state === 'unavailable') return { kind: 'missing', label: this._t('status_unavailable') };
    if (state.state === 'unknown') return { kind: 'muted', label: this._t('status_unknown') };
    return { kind: 'ready', label: this._t('status_ready') };
  }
  _refreshEntityStatuses() {
    this._shadow.querySelectorAll('.field-status').forEach(function(element) {
      var key = element.dataset.entityKey;
      var value = this._config[key] !== undefined ? this._config[key] : element.dataset.defaultEntity;
      var status = this._entityStatus(value, element.dataset.optional === 'true');
      var classes = 'field-status ' + status.kind;
      if (element.className !== classes) element.className = classes;
      if (element.textContent !== status.label) element.textContent = status.label;
    }, this);
  }
  _render() {
    var self = this;
    var cfg = this._config;
    this._shadow.innerHTML = '<style>' + editorStyles() + '</style>';
    this._sections().forEach(function(section) {
      var isOpen = !!self._open[section.key];
      var sectionEl = document.createElement('div');
      sectionEl.className = 'section';
      var header = document.createElement('button');
      header.type = 'button';
      header.className = 'section-header';
      header.setAttribute('aria-expanded', isOpen);
      header.setAttribute('aria-controls', 'section-' + section.key);
      header.innerHTML =
        '<span class="section-icon" aria-hidden="true">' + section.icon + '</span>' +
        '<span class="section-copy"><span class="section-title">' + section.title + '</span>' +
        (section.description ? '<span class="section-description">' + section.description + '</span>' : '') + '</span>' +
        '<span class="section-arrow' + (isOpen ? ' open' : '') + '" aria-hidden="true">▼</span>';
      var body = document.createElement('div');
      body.id = 'section-' + section.key;
      body.className = 'section-body' + (isOpen ? ' open' : '');
      header.addEventListener('click', function() {
        self._open[section.key] = !self._open[section.key];
        header.setAttribute('aria-expanded', self._open[section.key]);
        var arrow = header.querySelector('.section-arrow');
        if (self._open[section.key]) {
          body.classList.add('open');
          arrow.classList.add('open');
        } else {
          body.classList.remove('open');
          arrow.classList.remove('open');
        }
      });
      var renderField = function(f) {
        if (f.type === 'subheader') {
          var sub = document.createElement('div');
          sub.className = 'subhead';
          sub.textContent = f.label;
          return sub;
        }
        if (f.type === 'grid') {
          var grid = document.createElement('div');
          grid.className = 'field-grid';
          (f.fields || []).forEach(function(child) {
            grid.appendChild(renderField(child));
          });
          return grid;
        }
        var wrapper = document.createElement('div');
        var fieldId = 'field-' + section.key + '-' + f.key;
        var val = cfg[f.key] !== undefined ? cfg[f.key] : f.default;
        if (f.type === 'extra_list') {
          var listWrap = document.createElement('div');
          listWrap.className = 'extra-editor-list';
          var rawList = Array.isArray(cfg.extra_entities) ? cfg.extra_entities : [];
          var items = rawList.map(function(item) {
            if (typeof item === 'string') return { entity: item, name: '', icon: '' };
            return item && typeof item === 'object'
              ? { entity: item.entity || '', name: item.name || '', icon: item.icon || '' }
              : { entity: '', name: '', icon: '' };
          });
          var commitItems = function(nextItems) {
            var cleaned = nextItems.filter(function(it) { return it.entity || it.name || it.icon; }).map(function(it) {
              var obj = { entity: it.entity || '' };
              if (it.name) obj.name = it.name;
              if (it.icon) obj.icon = it.icon;
              return obj;
            });
            self._update('extra_entities', cleaned.length ? cleaned : '');
          };
          items.forEach(function(item, idx) {
            var row = document.createElement('div');
            row.className = 'extra-editor-row';
            var picker = document.createElement('ha-entity-picker');
            picker.setAttribute('allow-custom-entity', '');
            picker.value = item.entity || '';
            if (self._hass) picker.hass = self._hass;
            picker.addEventListener('value-changed', function(e) {
              items[idx] = { entity: e.detail.value || '', name: items[idx].name, icon: items[idx].icon };
              commitItems(items);
            });
            var hasIconPicker = typeof customElements !== 'undefined' && customElements.get('ha-icon-picker');
            var iconEl;
            if (hasIconPicker) {
              iconEl = document.createElement('ha-icon-picker');
              iconEl.setAttribute('label', self._t('editor_extra_icon_placeholder'));
              iconEl.value = item.icon || '';
              if (self._hass) iconEl.hass = self._hass;
              iconEl.addEventListener('value-changed', function(e) {
                items[idx] = { entity: items[idx].entity, name: items[idx].name, icon: e.detail.value || '' };
                commitItems(items);
              });
            } else {
              iconEl = document.createElement('input');
              iconEl.type = 'text';
              iconEl.value = item.icon || '';
              iconEl.placeholder = self._t('editor_extra_icon_placeholder');
              iconEl.addEventListener('change', function() {
                items[idx] = { entity: items[idx].entity, name: items[idx].name, icon: iconEl.value.trim() };
                commitItems(items);
              });
              if (typeof customElements !== 'undefined' && !self._waitingIconPicker) {
                self._waitingIconPicker = true;
                if (typeof window !== 'undefined' && window.loadCardHelpers) {
                  window.loadCardHelpers().catch(function() {});
                }
                customElements.whenDefined('ha-icon-picker').then(function() {
                  self._waitingIconPicker = false;
                  self._render();
                });
              }
            }
            var controls = document.createElement('div');
            controls.className = 'extra-editor-controls';
            var nameInp = document.createElement('input');
            nameInp.type = 'text';
            nameInp.value = item.name || '';
            nameInp.placeholder = self._t('editor_extra_name_placeholder');
            nameInp.addEventListener('change', function() {
              items[idx] = { entity: items[idx].entity, name: nameInp.value.trim(), icon: items[idx].icon };
              commitItems(items);
            });
            var delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'extra-remove-btn';
            delBtn.title = self._t('editor_extra_remove');
            delBtn.setAttribute('aria-label', self._t('editor_extra_remove'));
            delBtn.textContent = '✕';
            delBtn.addEventListener('click', function() {
              items.splice(idx, 1);
              commitItems(items);
              self._render();
            });
            controls.appendChild(nameInp);
            controls.appendChild(delBtn);
            row.appendChild(picker);
            row.appendChild(iconEl);
            row.appendChild(controls);
            listWrap.appendChild(row);
          });
          var addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'extra-add-btn';
          addBtn.textContent = self._t('editor_extra_add');
          addBtn.addEventListener('click', function() {
            items.push({ entity: '', name: '', icon: '' });
            self._config = Object.assign({}, self._config, { extra_entities: items });
            self._render();
          });
          listWrap.appendChild(addBtn);
          wrapper.appendChild(listWrap);
          return wrapper;
        }
        if (f.type === 'checkbox') {
          var toggleRow = document.createElement('label');
          toggleRow.className = 'toggle-row';
          var copy = document.createElement('div');
          copy.className = 'toggle-copy';
          var title = document.createElement('div');
          title.className = 'toggle-title';
          title.textContent = f.label;
          copy.appendChild(title);
          if (f.hint) {
            var hintEl = document.createElement('div');
            hintEl.className = 'field-hint';
            hintEl.textContent = f.hint;
            copy.appendChild(hintEl);
          }
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.className = 'toggle-input';
          chk.setAttribute('aria-label', f.label);
          chk.checked = val === true || val === 'true';
          chk.addEventListener('change', function() {
            self._update(f.key, chk.checked);
          });
          var pill = document.createElement('span');
          pill.className = 'toggle-pill';
          pill.setAttribute('aria-hidden', 'true');
          toggleRow.appendChild(copy);
          toggleRow.appendChild(chk);
          toggleRow.appendChild(pill);
          wrapper.appendChild(toggleRow);
          return wrapper;
        }
        var isSimpleInput = f.type !== 'color' && f.type !== 'entity';
        var fieldHead = document.createElement('div');
        fieldHead.className = 'field-head';
        var lbl = document.createElement(isSimpleInput ? 'label' : 'div');
        lbl.className = 'field-label';
        if (isSimpleInput) lbl.htmlFor = fieldId;
        lbl.textContent = f.label;
        fieldHead.appendChild(lbl);
        if (f.type === 'entity') {
          var statusEl = document.createElement('span');
          statusEl.className = 'field-status';
          statusEl.dataset.entityKey = f.key;
          statusEl.dataset.defaultEntity = f.default;
          statusEl.dataset.optional = String(!!f.optional);
          fieldHead.appendChild(statusEl);
        }
        wrapper.appendChild(fieldHead);
        if (f.type === 'color') {
          var colorRow = document.createElement('div');
          colorRow.className = 'color-row';
          var swatch = document.createElement('input');
          swatch.type = 'color';
          swatch.className = 'color-swatch';
          swatch.value = self._cssColorToHex(val || f.default);
          swatch.title = self._t('color_pick_title');
          swatch.setAttribute('aria-label', self._t('color_pick_aria', { label: f.label }));
          var textInput = document.createElement('input');
          textInput.type = 'text';
          textInput.className = 'color-text';
          textInput.value = val || f.default;
          textInput.placeholder = f.default;
          textInput.spellcheck = false;
          textInput.setAttribute('aria-label', self._t('color_text_aria', { label: f.label }));
          var resetBtn = document.createElement('button');
          resetBtn.className = 'color-reset';
          resetBtn.title = self._t('color_reset_title');
          resetBtn.setAttribute('aria-label', self._t('color_reset_aria', { label: f.label }));
          resetBtn.textContent = '↺';
          (function(fKey, fDefault, sw, txt) {
            sw.addEventListener('input', function() {
              txt.value = sw.value;
              self._update(fKey, sw.value);
            });
            txt.addEventListener('change', function() {
              var v = txt.value.trim();
              if (v) {
                sw.value = self._cssColorToHex(v);
                self._update(fKey, v);
              }
            });
            resetBtn.addEventListener('click', function() {
              txt.value = fDefault;
              sw.value = self._cssColorToHex(fDefault);
              self._update(fKey, fDefault);
            });
          })(f.key, f.default, swatch, textInput);
          colorRow.appendChild(swatch);
          colorRow.appendChild(textInput);
          colorRow.appendChild(resetBtn);
          wrapper.appendChild(colorRow);
        } else if (f.type === 'entity') {
          var picker = document.createElement('ha-entity-picker');
          picker.setAttribute('label', f.label);
          picker.setAttribute('allow-custom-entity', '');
          picker.value = val || '';
          if (self._hass) picker.hass = self._hass;
          picker.addEventListener('value-changed', function(e) {
            self._update(f.key, e.detail.value);
          });
          wrapper.appendChild(picker);
        } else if (f.type === 'device') {
          var deviceSelect = document.createElement('select');
          deviceSelect.id = fieldId;
          deviceSelect.className = 'device-select';
          deviceSelect.setAttribute('aria-label', f.label);
          deviceSelect.addEventListener('change', function() {
            self._selectFeederDevice(deviceSelect.value);
          });
          wrapper.appendChild(deviceSelect);
          var deviceStatus = document.createElement('div');
          deviceStatus.className = 'device-status';
          deviceStatus.id = fieldId + '-status';
          deviceStatus.setAttribute('aria-live', 'polite');
          deviceSelect.setAttribute('aria-describedby', deviceStatus.id);
          wrapper.appendChild(deviceStatus);
        } else if (f.type === 'select') {
          var sel = document.createElement('select');
          sel.id = fieldId;
          sel.className = 'editor-select';
          sel.setAttribute('aria-label', f.label);
          (f.options || []).forEach(function(opt) {
            var option = document.createElement('option');
            option.value = opt.value;
            option.textContent = opt.label;
            sel.appendChild(option);
          });
          sel.value = val !== undefined ? val : f.default;
          sel.addEventListener('change', function() {
            self._update(f.key, sel.value);
          });
          wrapper.appendChild(sel);
        } else {
          var inp = document.createElement('input');
          inp.type = f.type === 'number' ? 'number' : 'text';
          inp.id = fieldId;
          inp.value = val !== undefined ? val : '';
          inp.placeholder = String(f.default);
          inp.addEventListener('change', function() {
            var v = inp.type === 'number' ? parseInt(inp.value, 10) : inp.value.trim();
            if (inp.type === 'number' && isNaN(v)) v = '';
            self._update(f.key, v);
          });
          wrapper.appendChild(inp);
        }
        if (f.hint) {
          var hintEl = document.createElement('div');
          hintEl.className = 'field-hint';
          hintEl.textContent = f.hint;
          wrapper.appendChild(hintEl);
        }
        return wrapper;
      };
      section.fields.forEach(function(f) {
        body.appendChild(renderField(f));
      });
      sectionEl.appendChild(header);
      sectionEl.appendChild(body);
      self._shadow.appendChild(sectionEl);
    });
    this._populateDeviceSelects();
    this._refreshEntityStatuses();
  }
}

Object.getOwnPropertyNames(DeviceDiscovery.prototype).forEach(function(name) {
  if (name === 'constructor') return;
  if (Object.prototype.hasOwnProperty.call(AqaraFeederCardEditor.prototype, name)) {
    throw new Error('Editor mixin method collision: ' + name);
  }
  Object.defineProperty(AqaraFeederCardEditor.prototype, name,
    Object.getOwnPropertyDescriptor(DeviceDiscovery.prototype, name));
});
