import { writeStoredLanguage } from '../../i18n.js';

/** Settings tab. */
export class InfoTab {
  _renderInfoTab(container) {
    if (!container) return;
    var self = this;
    var lang = this._lang();
    var portionWeight = this._state(this._e('entity_portion_weight'), '-');
    var lock = this._state(this._e('entity_child_lock')) === 'on';
    var led = this._state(this._e('entity_led')) === 'on';
    var mode = this._modeState() || '-';
    var feedingSize = this._state(this._e('entity_feeding_size'), '-');
    var feedingSource = this._state(this._e('entity_feeding_source'), '-');
    var sourceKey = this._sourceKey(feedingSource);
    var sourceLabel = sourceKey ? this._t(sourceKey) : this._displayState(feedingSource);
    var updateEntity = this._e('entity_update');
    var fw = (this._hass && updateEntity && this._hass.states[updateEntity] && this._hass.states[updateEntity].attributes.installed_version) || '-';
    var actual = this._state(this._e('entity_schedule'), '-');
    var rawOpen = container.querySelector('.raw-details') && container.querySelector('.raw-details').open;
    var modeEntity = this._e('entity_mode');
    var modeAvailable = mode === 'schedule' || mode === 'manual';
    var modeRow = modeAvailable
      ? '<div class="info-row"><div class="info-row-label">' + this._t('mode_label') + '</div>' +
          '<div class="segmented" role="tablist" aria-label="' + this._t('mode_aria') + '">' +
            '<button class="seg-btn' + (mode === 'schedule' ? ' active' : '') + '" data-mode="schedule" role="tab" aria-selected="' + (mode === 'schedule') + '">' + this._t('mode_schedule') + '</button>' +
            '<button class="seg-btn' + (mode === 'manual' ? ' active' : '') + '" data-mode="manual" role="tab" aria-selected="' + (mode === 'manual') + '">' + this._t('mode_manual') + '</button>' +
          '</div></div>'
      : '<div class="info-row"><div class="info-row-label">' + this._t('mode_label') + '</div><div class="info-row-val">-</div></div>';
    var langRow =
      '<div class="info-row"><div class="info-row-label">' + this._t('language_label') + '</div>' +
        '<div class="segmented" role="tablist" aria-label="' + this._t('language_aria') + '">' +
          '<button class="seg-btn' + (lang === 'en' ? ' active' : '') + '" data-lang="en" role="tab" aria-selected="' + (lang === 'en') + '">EN</button>' +
          '<button class="seg-btn' + (lang === 'ru' ? ' active' : '') + '" data-lang="ru" role="tab" aria-selected="' + (lang === 'ru') + '">RU</button>' +
        '</div></div>';
    container.innerHTML =
      '<div class="info-grid">' +
        modeRow +
        langRow +
        '<div class="info-row"><div class="info-row-label">' + this._t('vibration_label') + '</div><div class="toggle ' + (this._config.vibration_enabled !== false ? 'on' : '') + '" id="toggle-vibration" role="switch" tabindex="0" aria-checked="' + (this._config.vibration_enabled !== false) + '" aria-label="' + this._t('vibration_label') + '"><div class="toggle-thumb"></div></div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('sound_label') + '</div><div class="toggle ' + (this._config.sound_enabled === true ? 'on' : '') + '" id="toggle-sound" role="switch" tabindex="0" aria-checked="' + (this._config.sound_enabled === true) + '" aria-label="' + this._t('sound_label') + '"><div class="toggle-thumb"></div></div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('portion_weight_label') + '</div>' +
          '<div class="info-row-val" style="display:flex;align-items:center;gap:8px;">' +
            '<button class="step-btn" id="pw-minus" style="width:36px;height:36px;font-size:14px;" aria-label="' + this._t('decrease_pw') + '">−</button>' +
            '<span id="pw-val">' + this._displayState(portionWeight) + '</span> ' + this._t('unit_g') +
            '<button class="step-btn" id="pw-plus" style="width:36px;height:36px;font-size:14px;" aria-label="' + this._t('increase_pw') + '">+</button>' +
          '</div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('last_source_label') + '</div><div class="info-row-val">' + sourceLabel + '</div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('last_size_label') + '</div><div class="info-row-val">' + this._displayState(feedingSize) + (Number.isFinite(parseFloat(feedingSize)) ? ' ' + this._t('unit_portions') : '') + '</div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('child_lock_label') + '</div><div class="toggle ' + (lock?'on':'') + '" id="toggle-lock" role="switch" tabindex="0" aria-checked="' + lock + '" aria-label="' + this._t('child_lock_label') + '"><div class="toggle-thumb"></div></div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('led_label') + '</div><div class="toggle ' + (led?'on':'') + '" id="toggle-led" role="switch" tabindex="0" aria-checked="' + led + '" aria-label="' + this._t('led_label') + '"><div class="toggle-thumb"></div></div></div>' +
        '<div class="info-row"><div class="info-row-label">' + this._t('firmware_label') + '</div><div class="info-row-val">' + fw + '</div></div>' +
        '<details class="raw-details"' + (rawOpen ? ' open' : '') + '><summary>' + this._t('raw_schedule') + '</summary><div class="raw-content">' + this._displayState(actual) + '</div></details>' +
      '</div>';
    container.querySelectorAll('.seg-btn[data-mode]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (!modeEntity) return;
        var target = btn.dataset.mode;
        if (mode === target) return;
        self._vibrate(15);
        container.querySelectorAll('.seg-btn[data-mode]').forEach(function(b) {
          var on = b.dataset.mode === target;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on);
        });
        self._setFeederMode(target).catch(function() {
          self._showSnackbar(self._t('change_mode_error'));
          self._renderTab('info');
        });
      });
    });
    container.querySelectorAll('.seg-btn[data-lang]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var target = btn.dataset.lang;
        if (self._lang() === target) return;
        self._vibrate(10);
        self._localLang = target;
        writeStoredLanguage(target);
        self._render();
      });
    });
    var parsedPw = parseFloat(portionWeight);
    var pw = isNaN(parsedPw) ? 5 : parsedPw;
    var pwAvailable = !isNaN(parsedPw);
    var pwEl = container.querySelector('#pw-val');
    var pwEntity = this._e('entity_portion_weight');
    var pwMinusBtn = container.querySelector('#pw-minus');
    var pwPlusBtn = container.querySelector('#pw-plus');
    var updatePwButtons = function() {
      pwMinusBtn.disabled = !pwAvailable || !pwEntity || pw <= 1;
      pwPlusBtn.disabled = !pwAvailable || !pwEntity || pw >= 20;
    };
    pwMinusBtn.addEventListener('click', function() {
      if (!pwAvailable || !pwEntity || pw <= 1) return;
      pw--; pwEl.textContent = pw; updatePwButtons();
      self._hass.callService('number', 'set_value', { entity_id: pwEntity, value: pw });
    });
    pwPlusBtn.addEventListener('click', function() {
      if (!pwAvailable || !pwEntity || pw >= 20) return;
      pw++; pwEl.textContent = pw; updatePwButtons();
      self._hass.callService('number', 'set_value', { entity_id: pwEntity, value: pw });
    });
    updatePwButtons();
    var bindToggle = function(el, handler) {
      if (!el) return;
      el.addEventListener('click', handler);
      el.addEventListener('keydown', function(e) {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handler.call(el); }
      });
    };
    bindToggle(container.querySelector('#toggle-vibration'), function() {
      var isOn = this.classList.toggle('on');
      this.setAttribute('aria-checked', isOn);
      self._config.vibration_enabled = isOn;
      if (isOn && navigator.vibrate) navigator.vibrate([10, 20, 10]);
    });
    bindToggle(container.querySelector('#toggle-sound'), function() {
      var isOn = this.classList.toggle('on');
      this.setAttribute('aria-checked', isOn);
      self._config.sound_enabled = isOn;
      if (isOn) self._clickFeedback();
    });
    var lockEntity = this._e('entity_child_lock');
    bindToggle(container.querySelector('#toggle-lock'), function() {
      if (!lockEntity) return;
      self._vibrate([10, 20, 10]);
      var isOn = this.classList.toggle('on');
      this.setAttribute('aria-checked', isOn);
      self._hass.callService('switch', isOn ? 'turn_on' : 'turn_off', { entity_id: lockEntity });
    });
    var ledEntity = this._e('entity_led');
    bindToggle(container.querySelector('#toggle-led'), function() {
      if (!ledEntity) return;
      self._vibrate([10, 20, 10]);
      var isOn = this.classList.toggle('on');
      this.setAttribute('aria-checked', isOn);
      self._hass.callService('switch', isOn ? 'turn_on' : 'turn_off', { entity_id: ledEntity });
    });
  }
}
