/** Schedule tab. */
export class ScheduleTab {
  _renderScheduleTab(container) {
    if (!container) return;
    if (!this._scheduleSupported()) {
      this._isLoading = false;
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#535865" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></div>' +
          '<div class="empty-state-text"><strong>' + this._t('zha_schedule_title') + '</strong><br>' + this._t('zha_schedule_text') + '</div>' +
        '</div>';
      return;
    }
    var self = this;
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var schedules = this._getSchedules();
    var maxSchedules = this._config.max_schedules || 6;
    if (schedules === null) {
      this._isLoading = true;
      var skel = '';
      for (var i = 0; i < 3; i++) {
        skel += '<div class="sched-skeleton">' +
                  '<div class="skel-dot"></div>' +
                  '<div class="skel-time"></div>' +
                  '<div class="skel-info"><div class="skel-line skel-line-1"></div><div class="skel-line skel-line-2"></div></div>' +
                  '<div class="skel-status"></div>' +
                '</div>';
      }
      container.innerHTML =
        '<div class="schedule-list">' + skel + '</div>' +
        '<div class="skel-hint">' + this._t('waiting_schedule') + '</div>';
      return;
    }
    this._isLoading = false;
    if (schedules.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#535865" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>' +
          '<div class="empty-state-text"><strong>' + this._t('empty_schedule_title') + '</strong><br>' + this._t('empty_schedule_sub') + '</div>' +
        '</div>' +
        '<div class="sched-actions">' +
          '<button class="add-btn" id="add-slot-btn" style="flex:1;">' + this._t('add_feeding') + '</button>' +
        '</div>';
      container.querySelector('#add-slot-btn').addEventListener('click', function() {
        self._vibrate(10);
        self._schedules.push({ hour: 8, minute: 0, size: 3 });
        self._markPending();
        self._renderTab('schedule');
        setTimeout(function() { self._openEditPopup(0, true); }, 50);
      });
      return;
    }
    var indexed = schedules.map(function(s, i) { return { s: s, i: i }; });
    indexed.sort(function(a, b) {
      return (a.s.hour * 60 + a.s.minute) - (b.s.hour * 60 + b.s.minute);
    });
    var nextIdx = -1;
    var minDiff = Infinity;
    indexed.forEach(function(item, idx) {
      var sm = item.s.hour * 60 + item.s.minute;
      var diff = sm > nowMin ? sm - nowMin : sm + 1440 - nowMin;
      if (diff < minDiff) { minDiff = diff; nextIdx = idx; }
    });
    var html = this._manualModeBanner() + '<div class="schedule-list" id="sched-list">';
    indexed.forEach(function(item, idx) {
      var s = item.s;
      var sm = s.hour * 60 + s.minute;
      var passed = sm <= nowMin;
      var isNext = idx === nextIdx;
      var statusClass = passed ? 'done' : isNext ? 'next-s' : 'pending';
      var statusText = passed ? self._lbl('label_status_passed') : isNext ? self._lbl('label_status_next') : self._lbl('label_status_pending');
      var dotClass = passed ? 'passed' : isNext ? 'next-d' : '';
      var timeClass = passed ? 'passed' : '';
      var portionWeight = parseFloat(self._state(self._e('entity_portion_weight'), '5')) || 5;
      var grams = Math.round(s.size * portionWeight);
      var timeStr = self._pad(s.hour) + ':' + self._pad(s.minute);
      html +=
        '<div class="sched-item" data-slot="' + idx + '" title="' + self._t('edit_feeding_title') + '" tabindex="0" role="button" aria-label="' + self._t('edit_feeding_aria', { time: timeStr, size: s.size, status: statusText }) + '">' +
          '<div class="sched-dot ' + dotClass + '"></div>' +
          '<div class="sched-time ' + timeClass + '">' + timeStr + '</div>' +
          '<div class="sched-info">' +
            '<div class="sched-portions">' + s.size + ' ' + self._t('unit_portions') + '</div>' +
            '<div class="sched-grams">~' + grams + ' ' + self._t('unit_g') + '</div>' +
          '</div>' +
          '<span class="sched-status ' + statusClass + '">' + statusText + '</span>' +
          '<span class="sched-edit-hint"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></span>' +
          '<button class="sched-delete" data-del="' + idx + '" title="' + self._t('delete_title') + '" aria-label="' + self._t('delete_aria', { time: timeStr }) + '"><div class="sched-delete-inner"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></div></button>' +
        '</div>';
    });
    html += '</div>';
    var diverges = this._hasDivergence();
    html += '<div class="sched-actions">';
    if (schedules.length < maxSchedules) {
      html += '<button class="add-btn" id="add-slot-btn">' + this._t('add_short') + '</button>';
    }
    if (diverges) {
      html += '<button class="add-btn warn" id="sync-btn" title="' + this._t('sync_title') + '" aria-label="' + this._t('sync_aria') + '"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg></button>';
    }
    html += '<button class="apply-btn' + (this._pending ? ' pulse' : '') + '" id="apply-btn">' + (this._pending ? this._t('apply_pending') : this._t('apply_default')) + '</button>';
    html += '</div>';
    container.innerHTML = html;
    this._bindManualModeBanner(container);
    container.querySelectorAll('.sched-item').forEach(function(el) {
      el.addEventListener('keydown', function(e) {
        if (e.target !== el) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      });
      el.addEventListener('click', function(e) {
        if (e.target.closest && e.target.closest('.sched-delete')) return;
        self._vibrate(10);
        var sortedIdx = parseInt(el.dataset.slot, 10);
        var item = indexed[sortedIdx];
        if (!item) return;
        self._openEditPopup(item.i);
      });
    });
    container.querySelectorAll('.sched-delete').forEach(function(btn) {
      var sortedIdx = parseInt(btn.dataset.del, 10);
      var item = indexed[sortedIdx];
      if (!item) return;
      var origIdx = item.i;
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        self._vibrate(10);
        var removed = self._schedules[origIdx];
        if (!removed) return;
        self._schedules = self._schedules.filter(function(_, i) { return i !== origIdx; });
        self._undo = { schedule: removed, index: origIdx };
        self._markPending();
        self._renderTab('schedule');
        self._showSnackbar(
          self._t('deleted_snackbar', { time: self._pad(removed.hour) + ':' + self._pad(removed.minute) }),
          self._t('undo'),
          function() {
            if (!self._undo) return;
            var restoreIdx = Math.min(self._undo.index, self._schedules.length);
            self._schedules.splice(restoreIdx, 0, self._undo.schedule);
            self._undo = null;
            if (!self._hasDivergence()) { self._pending = false; self._lastSent = null; }
            self._renderHeader();
            self._renderTab('schedule');
          }
        );
      });
    });
    var addBtn = container.querySelector('#add-slot-btn');
    if (addBtn) {
      addBtn.addEventListener('click', function() {
        self._vibrate(10);
        var last = self._schedules[self._schedules.length - 1];
        var newHour = last ? (last.hour + 2) % 24 : 8;
        self._schedules.push({ hour: newHour, minute: 0, size: 3 });
        self._markPending();
        self._renderTab('schedule');
        setTimeout(function() { self._openEditPopup(self._schedules.length - 1, true); }, 50);
      });
    }
    var syncBtn = container.querySelector('#sync-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', function() {
        self._vibrate(15);
        var actual = self._getActualSchedule();
        self._schedules = actual.map(function(a) {
          return { hour: a.hour, minute: a.minute, size: a.size };
        });
        self._pending = false;
        self._lastSent = null;
        self._undo = null;
        self._renderHeader();
        self._renderTab('schedule');
        self._showSnackbar(self._t('synced_snackbar'));
      });
    }
    var applyBtn = container.querySelector('#apply-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', async function() {
        if (applyBtn.disabled) return;
        if (!self._schedules || self._schedules.length === 0) return;
        applyBtn.disabled = true;
        applyBtn.style.opacity = '0.6';
        self._vibrate([10, 20, 10]);
        try {
          await self._sendSchedule();
          self._renderHeader();
          self._showSent();
        } catch (error) {
          applyBtn.disabled = false;
          applyBtn.style.opacity = '';
          self._showMqttError(error, self._t('send_schedule_error'));
          return;
        }
        setTimeout(function() {
          applyBtn.disabled = false;
          applyBtn.style.opacity = '';
        }, 1500);
      });
    }
  }
  // In "manual" mode the feeder ignores its schedule entirely, so the list
  // above would look fine while nothing gets dispensed. Make that loud.
  _manualModeBanner() {
    if (this._modeState() !== 'manual') return '';
    return '<div class="mode-warn" role="alert">' +
      '<div class="mode-warn-text"><strong>' + this._t('manual_banner_title') + '</strong>' +
      this._t('manual_banner_text') + '</div>' +
      '<button class="mode-warn-btn" id="enable-schedule-btn">' + this._t('enable_schedule') + '</button>' +
    '</div>';
  }
  _bindManualModeBanner(container) {
    var self = this;
    var btn = container.querySelector('#enable-schedule-btn');
    var modeEntity = this._e('entity_mode');
    if (!btn || !modeEntity) return;
    btn.addEventListener('click', function() {
      if (btn.disabled) return;
      btn.disabled = true;
      self._vibrate([10, 20, 10]);
      self._setFeederMode('schedule')
        .catch(function() {
          btn.disabled = false;
          self._showSnackbar(self._t('change_mode_error'));
        });
    });
  }
}
