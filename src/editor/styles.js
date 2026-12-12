/** Shadow-DOM CSS for the config editor. */
export function editorStyles() {
  return (
    ':host{display:block;font-family:var(--primary-font-family,Roboto,sans-serif);color:var(--primary-text-color,#fff);}' +
    '*{box-sizing:border-box;}' +
    '.section{margin-bottom:8px;border:1px solid var(--divider-color,rgba(255,255,255,.12));border-radius:12px;overflow:hidden;background:var(--card-background-color,rgba(255,255,255,.025));}' +
    '.section-header{width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;user-select:none;}' +
    '.section-header:hover{background:rgba(255,255,255,.035);}' +
    '.section-icon{flex-shrink:0;display:flex;align-items:center;color:var(--secondary-text-color,#89909a);}' +
    '.section-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;}' +
    '.section-title{font-size:13px;font-weight:600;color:var(--primary-text-color,#fff);}' +
    '.section-description{font-size:11px;line-height:1.35;color:var(--secondary-text-color,#89909a);}' +
    '.section-arrow{font-size:11px;color:var(--secondary-text-color,#888);transition:transform .2s;}' +
    '.section-arrow.open{transform:rotate(180deg);}' +
    '.section-body{padding:2px 14px 14px;display:none;flex-direction:column;gap:12px;}' +
    '.section-body.open{display:flex;}' +
    '.field-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;}' +
    '.field-head{min-height:16px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;}' +
    '.field-label{display:block;font-size:12px;color:var(--secondary-text-color,#adb3bb);}' +
    '.field-hint{font-size:11px;line-height:1.35;color:var(--secondary-text-color,#89909a);margin-top:4px;}' +
    '.field-status{flex:0 0 auto;font-size:10px;font-weight:600;line-height:18px;padding:0 7px;border-radius:9px;}' +
    '.field-status.ready{background:rgba(99,214,140,.12);color:rgb(126,227,160);}' +
    '.field-status.missing{background:rgba(255,145,138,.12);color:rgb(255,165,158);}' +
    '.field-status.muted{background:rgba(255,255,255,.06);color:var(--secondary-text-color,#9aa0a6);}' +
    '.subhead{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--secondary-text-color,#89909a);padding-top:6px;border-top:1px solid var(--divider-color,rgba(255,255,255,.08));}' +
    '.subhead:first-child{border-top:0;padding-top:2px;}' +
    'ha-entity-picker{display:block;}' +
    '.device-select,.editor-select{width:100%;padding:8px 10px;background:var(--input-fill-color,rgba(255,255,255,.08));' +
      'border:1px solid var(--input-ink-color,rgba(255,255,255,.12));border-radius:8px;' +
      'color:var(--primary-text-color,#fff);font-size:13px;outline:none;}' +
    '.device-select:focus,.editor-select:focus{border-color:var(--primary-color,#f5c842);}' +
    '.device-select option,.editor-select option{background:var(--card-background-color,#202127);color:var(--primary-text-color,#fff);}' +
    '.device-status{font-size:11px;line-height:1.4;color:var(--secondary-text-color,#89909a);margin-top:4px;}' +
    'input[type=text],input[type=number]{width:100%;padding:8px 10px;' +
      'background:var(--input-fill-color,rgba(255,255,255,.08));' +
      'border:1px solid var(--input-ink-color,rgba(255,255,255,.12));' +
      'border-radius:8px;color:var(--primary-text-color,#fff);font-size:13px;outline:none;}' +
    'input:focus{border-color:var(--primary-color,#f5c842);}' +
    '.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;padding:2px 0;user-select:none;}' +
    '.toggle-copy{flex:1;min-width:0;}' +
    '.toggle-title{font-size:13px;color:var(--primary-text-color,#fff);}' +
    '.toggle-input{position:absolute;opacity:0;width:0;height:0;}' +
    '.toggle-pill{position:relative;flex-shrink:0;width:38px;height:22px;border-radius:11px;background:rgba(255,255,255,.16);transition:background .15s;}' +
    '.toggle-pill::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;}' +
    '.toggle-input:checked+.toggle-pill{background:var(--primary-color,#f5c842);}' +
    '.toggle-input:checked+.toggle-pill::after{transform:translateX(16px);}' +
    '.color-row{display:flex;align-items:center;gap:6px;}' +
    '.color-swatch{width:32px;height:32px;border-radius:8px;border:1px solid var(--input-ink-color,rgba(255,255,255,.12));cursor:pointer;flex-shrink:0;padding:2px;background:transparent;}' +
    '.color-text{flex:1;min-width:0;padding:7px 8px;background:var(--input-fill-color,rgba(255,255,255,.08));border:1px solid var(--input-ink-color,rgba(255,255,255,.12));border-radius:8px;color:var(--primary-text-color,#fff);font-size:12px;font-family:monospace;outline:none;}' +
    '.color-text:focus{border-color:var(--primary-color,#f5c842);}' +
    '.color-reset{width:32px;height:32px;border-radius:8px;border:none;background:rgba(255,255,255,.06);color:#888;font-size:12px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;}' +
    '.color-reset:hover{background:rgba(255,255,255,.12);color:#fff;}' +
    '.extra-editor-list{display:flex;flex-direction:column;gap:8px;}' +
    '.extra-editor-row{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid var(--divider-color,rgba(255,255,255,.08));}' +
    '.extra-editor-controls{display:flex;align-items:center;gap:8px;}' +
    '.extra-editor-controls input{flex:1;}' +
    '.extra-remove-btn{width:34px;height:34px;border-radius:8px;border:none;background:rgba(255,145,138,.12);color:rgb(255,165,158);cursor:pointer;flex-shrink:0;font-size:14px;display:flex;align-items:center;justify-content:center;}' +
    '.extra-remove-btn:hover{background:rgba(255,145,138,.22);}' +
    '.extra-add-btn{width:100%;padding:9px 12px;border-radius:8px;border:1px dashed var(--divider-color,rgba(255,255,255,.2));background:transparent;color:var(--primary-text-color,#fff);font-size:12px;font-weight:500;cursor:pointer;}' +
    '.extra-add-btn:hover{background:rgba(255,255,255,.04);border-color:var(--primary-color,#f5c842);}' +
    '@media(max-width:440px){.field-grid{grid-template-columns:1fr;}.section-header{padding:11px 12px}.section-body{padding:2px 12px 12px;}}'
  );
}
