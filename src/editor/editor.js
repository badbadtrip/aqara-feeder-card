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
    this._open = { general: true, colors: false, labels: false, entities_schedule: false, entities_stats: false, entities_control: false, entities_device: false };
  }
  set hass(hass) {
    this._hass = hass;
    this._loadDeviceRegistry();
    this._shadow.querySelectorAll('ha-entity-picker').forEach(function(p) { p.hass = hass; });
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
    if (key === 'language') {
      this._render();
    } else {
      if (newCfg.device_id && isFeederField) this._populateDeviceSelects();
      this._refreshEntityStatuses();
    }
    this._fire(newCfg);
  }
  _sections() {
    return editorSections(this._lang());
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
      section.fields.forEach(function(f) {
        var wrapper = document.createElement('div');
        var fieldId = 'field-' + section.key + '-' + f.key;
        var isSimpleInput = f.type !== 'color' && f.type !== 'entity' && f.type !== 'checkbox';
        var fieldHead = document.createElement('div');
        fieldHead.className = 'field-head';
        var lbl = document.createElement(isSimpleInput ? 'label' : 'div');
        lbl.className = 'field-label';
        if (isSimpleInput) lbl.htmlFor = fieldId;
        lbl.textContent = f.label;
        fieldHead.appendChild(lbl);
        var val = cfg[f.key] !== undefined ? cfg[f.key] : f.default;
        if (f.type === 'entity') {
          var statusEl = document.createElement('span');
          statusEl.className = 'field-status';
          statusEl.dataset.entityKey = f.key;
          statusEl.dataset.defaultEntity = f.default;
          statusEl.dataset.optional = String(!!f.note);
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
        } else if (f.type === 'checkbox') {
          var checkboxWrapper = document.createElement('label');
          checkboxWrapper.style.cssText = 'display:flex;align-items:center;gap:10px;cursor:pointer;';
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.setAttribute('aria-label', f.label);
          chk.checked = val === true || val === 'true';
          chk.style.cssText = 'width:18px;height:18px;cursor:pointer;';
          chk.addEventListener('change', function() {
            self._update(f.key, chk.checked);
          });
          var chkLabel = document.createElement('span');
          chkLabel.textContent = self._t('checkbox_enabled');
          chkLabel.style.cssText = 'font-size:12px;color:var(--primary-text-color,#fff);';
          checkboxWrapper.appendChild(chk);
          checkboxWrapper.appendChild(chkLabel);
          wrapper.appendChild(checkboxWrapper);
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
        if (f.note) {
          var noteEl = document.createElement('div');
          noteEl.className = 'note ' + f.note.type;
          var icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>';
          noteEl.innerHTML = '<span class="note-icon">' + icon + '</span><span>' + f.note.text + '</span>';
          wrapper.appendChild(noteEl);
        }
        body.appendChild(wrapper);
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
