/** Small formatting helpers. */
export class Formatting {
  _displayState(state, labels) {
    if (state === 'unavailable') return this._t('state_unavailable');
    if (state === 'unknown') return this._t('state_unknown');
    return labels && Object.prototype.hasOwnProperty.call(labels, state) ? labels[state] : state;
  }
  _pad(n) { return String(Math.round(n)).padStart(2, '0'); }
  _formatCountdown(sec) {
    if (sec == null || sec < 0) return '';
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    if (h > 0) return this._t('time_hm', { h: h, m: m });
    if (m > 0) return this._t('time_m', { m: m });
    return this._t('time_lt_1m');
  }
  _formatGrams(g) {
    var ug = this._t('unit_g');
    if (g === '-' || g === undefined || g === null) return { val: '-', unit: ug };
    var n = parseFloat(g);
    if (isNaN(n)) return { val: g, unit: ug };
    if (n >= 1000) {
      var val = (n / 1000).toFixed(1);
      if (this._lang() === 'ru') val = val.replace('.', ',');
      return { val: val, unit: this._t('unit_kg') };
    }
    return { val: String(Math.round(n)), unit: ug };
  }
}
