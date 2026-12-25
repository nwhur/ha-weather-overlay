/**
 * Home Assistant Lovelace Card: custom:weather-overlay-card (v2.0.0-beta.1)
 *
 * Layouts:
 *   - compact (default): single-row status + Auto/Off buttons + expand toggle
 *   - full: effect chip grid + 5-min preview toggle + live density/speed/opacity sliders
 *
 * Features:
 *   - Built-in visual card editor (`weather-overlay-card-editor`)
 *   - Automatic HA Labs `winter_mode` conflict banner (links to /config/labs)
 */
(() => {
  const EFFECT_META = [
    { id: 'off', label: 'Off', icon: 'mdi:close-circle-outline' },
    { id: 'snow', label: 'Snow', icon: 'mdi:weather-snowy' },
    { id: 'snow_windy', label: 'Snow+Wind', icon: 'mdi:weather-snowy-heavy' },
    { id: 'sleet', label: 'Sleet', icon: 'mdi:weather-snowy-rainy' },
    { id: 'sleet_windy', label: 'Sleet+Wind', icon: 'mdi:weather-snowy-rainy' },
    { id: 'rain', label: 'Rain', icon: 'mdi:weather-rainy' },
    { id: 'rain_windy', label: 'Rain+Wind', icon: 'mdi:weather-pouring' },
    { id: 'pouring', label: 'Pouring', icon: 'mdi:weather-pouring' },
    { id: 'pouring_windy', label: 'Pour+Wind', icon: 'mdi:weather-pouring' },
    { id: 'thunderstorm', label: 'Storm', icon: 'mdi:weather-lightning-rainy' },
    { id: 'thunderstorm_windy', label: 'Storm+Wind', icon: 'mdi:weather-lightning-rainy' },
    { id: 'lightning', label: 'Lightning', icon: 'mdi:weather-lightning' },
    { id: 'lightning_windy', label: 'Bolt+Wind', icon: 'mdi:weather-lightning' },
    { id: 'fog', label: 'Fog', icon: 'mdi:weather-fog' },
    { id: 'fog_windy', label: 'Fog+Wind', icon: 'mdi:weather-fog' },
    { id: 'hail', label: 'Hail', icon: 'mdi:weather-hail' },
    { id: 'hail_windy', label: 'Hail+Wind', icon: 'mdi:weather-hail' },
    { id: 'windy', label: 'Wind', icon: 'mdi:weather-windy' },
    { id: 'cherry_blossom', label: 'Blossom', icon: 'mdi:flower-outline' },
    { id: 'cherry_blossom_windy', label: 'Blossom+W', icon: 'mdi:flower' },
    { id: 'clear_night', label: 'Stars', icon: 'mdi:weather-night' },
    { id: 'sunny', label: 'Sunny', icon: 'mdi:weather-sunny' },
  ];

  const META_BY_ID = Object.fromEntries(EFFECT_META.map((e) => [e.id, e]));

  const MODE_ENTITY = 'select.weather_overlay_mode';
  const ACTIVE_ENTITY = 'sensor.weather_overlay_active_effect';
  const DENSITY_ENTITY = 'number.weather_overlay_density';
  const SPEED_ENTITY = 'number.weather_overlay_speed';
  const OPACITY_ENTITY = 'number.weather_overlay_opacity';

  class WeatherOverlayCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._config = {
        layout: 'compact',
        title: 'Weather Overlay',
        preview_minutes: 5,
        show_sliders: true,
      };
      this._hass = null;
      this._expanded = false;
      this._previewMode = false;
      this._labsChecked = false;
      this._winterModeConflict = false;
      this._renderSig = '';
    }

    static getConfigElement() {
      return document.createElement('weather-overlay-card-editor');
    }

    static getStubConfig() {
      return {
        type: 'custom:weather-overlay-card',
        layout: 'compact',
        title: 'Weather Overlay',
        preview_minutes: 5,
        show_sliders: true,
      };
    }

    setConfig(config) {
      if (!config) throw new Error('Invalid configuration');
      this._config = {
        layout: config.layout === 'full' ? 'full' : 'compact',
        title: config.title || 'Weather Overlay',
        preview_minutes: Number(config.preview_minutes) > 0 ? Number(config.preview_minutes) : 5,
        show_sliders: config.show_sliders !== false,
      };
      this._expanded = this._config.layout === 'full';
      this._renderSig = '';
      this._render();
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._labsChecked && hass && typeof hass.callWS === 'function') {
        this._labsChecked = true;
        this._checkWinterMode();
      }
      const sig = this._computeSig();
      if (sig !== this._renderSig) {
        this._renderSig = sig;
        this._render();
      }
    }

    async _checkWinterMode() {
      try {
        const res = await this._hass.callWS({ type: 'labs/list' });
        const features = (res && res.features) || [];
        const winter = features.find(
          (f) => f.domain === 'frontend' && f.preview_feature === 'winter_mode'
        );
        const enabled = Boolean(winter && winter.enabled);
        if (enabled !== this._winterModeConflict) {
          this._winterModeConflict = enabled;
          this._renderSig = '';
          this._render();
        }
      } catch (_err) {
        // Non-admin users may not have access to labs/list; ignore silently
      }
    }

    _computeSig() {
      if (!this._hass || !this._hass.states) return '';
      const s = this._hass.states;
      const a = s[ACTIVE_ENTITY];
      const m = s[MODE_ENTITY];
      return [
        m ? m.state : '',
        a ? a.state : '',
        a && a.attributes ? a.attributes.preview_active : '',
        a && a.attributes ? a.attributes.preview_until : '',
        s[DENSITY_ENTITY] ? s[DENSITY_ENTITY].state : '',
        s[SPEED_ENTITY] ? s[SPEED_ENTITY].state : '',
        s[OPACITY_ENTITY] ? s[OPACITY_ENTITY].state : '',
        this._expanded ? '1' : '0',
        this._previewMode ? '1' : '0',
        this._winterModeConflict ? '1' : '0',
        this._config.layout,
        this._config.title,
        this._config.preview_minutes,
        this._config.show_sliders ? '1' : '0',
      ].join('|');
    }

    _callService(domain, service, data) {
      if (!this._hass) return;
      this._hass.callService(domain, service, data);
    }

    _setMode(mode) {
      this._callService('select', 'select_option', {
        entity_id: MODE_ENTITY,
        option: mode,
      });
    }

    _selectEffectChip(effectId) {
      if (this._previewMode && effectId !== 'off') {
        this._callService('weather_overlay', 'preview', {
          effect: effectId,
          duration_minutes: this._config.preview_minutes,
        });
      } else {
        this._setMode(effectId);
      }
    }

    _cancelPreview() {
      this._callService('weather_overlay', 'cancel_preview', {});
    }

    _setNumber(entityId, value) {
      this._callService('number', 'set_value', {
        entity_id: entityId,
        value: Number(value),
      });
    }

    getCardSize() {
      return this._expanded || this._config.layout === 'full' ? 5 : 2;
    }

    _render() {
      const states = (this._hass && this._hass.states) || {};
      const modeObj = states[MODE_ENTITY];
      const activeObj = states[ACTIVE_ENTITY];
      const mode = modeObj ? modeObj.state : 'auto';
      const active = activeObj ? activeObj.state : 'off';
      const attrs = (activeObj && activeObj.attributes) || {};
      const previewActive = Boolean(attrs.preview_active);

      const density = states[DENSITY_ENTITY] ? parseFloat(states[DENSITY_ENTITY].state) : 1.0;
      const speed = states[SPEED_ENTITY] ? parseFloat(states[SPEED_ENTITY].state) : 1.0;
      const opacity = states[OPACITY_ENTITY] ? parseFloat(states[OPACITY_ENTITY].state) : 1.0;

      const meta = META_BY_ID[active] || { id: active, label: active, icon: 'mdi:weather-partly-cloudy' };
      const showFull = this._config.layout === 'full' || this._expanded;

      const bannerHtml = this._winterModeConflict
        ? `<div class="labs-banner" role="alert">
             <ha-icon icon="mdi:alert-outline"></ha-icon>
             <span>HA 실험실 <b>Winter mode</b>가 켜져 있어 눈 효과가 중복됩니다.</span>
             <a href="/config/labs">실험실 이동</a>
           </div>`
        : '';

      const previewBadgeHtml = previewActive
        ? `<button class="pill warn" data-action="cancel-preview" title="Cancel preview">
             <ha-icon icon="mdi:timer-sand"></ha-icon>
             미리보기 취소
           </button>`
        : '';

      const fullHtml = showFull
        ? `
          <div class="section-bar">
            <button class="pill ${this._previewMode ? 'active' : ''}" data-action="toggle-preview-mode">
              <ha-icon icon="mdi:clock-outline"></ha-icon>
              ${this._config.preview_minutes}분 미리보기 모드 ${this._previewMode ? 'ON' : 'OFF'}
            </button>
            ${previewBadgeHtml}
          </div>
          <div class="chip-grid">
            ${EFFECT_META.map(
              (e) => `<button class="chip ${active === e.id && (mode !== 'auto' || previewActive) ? 'selected' : ''}" data-effect="${e.id}">
                        <ha-icon icon="${e.icon}"></ha-icon>
                        <span>${e.label}</span>
                      </button>`
            ).join('')}
          </div>
          ${
            this._config.show_sliders
              ? `<div class="sliders">
                  <label class="slider-row">
                    <span>밀도</span>
                    <input type="range" min="0.3" max="2.0" step="0.1" value="${Number.isFinite(density) ? density : 1.0}" data-num="${DENSITY_ENTITY}" />
                    <span class="val">${(Number.isFinite(density) ? density : 1.0).toFixed(1)}×</span>
                  </label>
                  <label class="slider-row">
                    <span>속도</span>
                    <input type="range" min="0.4" max="2.0" step="0.1" value="${Number.isFinite(speed) ? speed : 1.0}" data-num="${SPEED_ENTITY}" />
                    <span class="val">${(Number.isFinite(speed) ? speed : 1.0).toFixed(1)}×</span>
                  </label>
                  <label class="slider-row">
                    <span>투명도</span>
                    <input type="range" min="0.2" max="1.0" step="0.05" value="${Number.isFinite(opacity) ? opacity : 1.0}" data-num="${OPACITY_ENTITY}" />
                    <span class="val">${Math.round((Number.isFinite(opacity) ? opacity : 1.0) * 100)}%</span>
                  </label>
                </div>`
              : ''
          }
        `
        : '';

      this.shadowRoot.innerHTML = `
        <style>
          ha-card {
            padding: 12px 14px;
            display: flex;
            flex-direction: column;
            gap: 10px;
            font-family: var(--paper-font-body1_-_font-family, inherit);
          }
          .labs-banner {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 10px;
            border-radius: 10px;
            background: rgba(255, 167, 38, 0.16);
            border: 1px solid rgba(255, 167, 38, 0.45);
            font-size: 12px;
            color: var(--primary-text-color);
          }
          .labs-banner ha-icon { --mdc-icon-size: 18px; color: #f59e0b; flex-shrink: 0; }
          .labs-banner span { flex: 1; }
          .labs-banner a {
            color: var(--primary-color);
            font-weight: 600;
            text-decoration: none;
            white-space: nowrap;
          }
          .header {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .icon-badge {
            width: 36px;
            height: 36px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.14);
            color: var(--primary-color);
            flex-shrink: 0;
          }
          .titles { flex: 1; min-width: 0; }
          .title { font-weight: 600; font-size: 14px; color: var(--primary-text-color); }
          .subtitle { font-size: 12px; color: var(--secondary-text-color); }
          .actions { display: flex; align-items: center; gap: 6px; }
          button {
            border: 1px solid var(--divider-color, rgba(127,127,127,0.28));
            background: var(--card-background-color, transparent);
            color: var(--primary-text-color);
            border-radius: 10px;
            cursor: pointer;
            font: inherit;
          }
          .pill {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 5px 9px;
            font-size: 12px;
            font-weight: 500;
          }
          .pill ha-icon { --mdc-icon-size: 15px; }
          .pill.active {
            background: var(--primary-color);
            color: var(--text-primary-color, #fff);
            border-color: var(--primary-color);
          }
          .pill.warn {
            border-color: rgba(245, 158, 11, 0.6);
            color: #f59e0b;
          }
          .section-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 6px;
          }
          .chip-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
            gap: 6px;
          }
          .chip {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 3px;
            padding: 7px 4px;
            font-size: 11px;
            border-radius: 10px;
          }
          .chip ha-icon { --mdc-icon-size: 18px; }
          .chip.selected {
            background: var(--primary-color);
            color: var(--text-primary-color, #fff);
            border-color: var(--primary-color);
          }
          .sliders {
            display: flex;
            flex-direction: column;
            gap: 6px;
            padding-top: 4px;
            border-top: 1px solid var(--divider-color, rgba(127,127,127,0.2));
          }
          .slider-row {
            display: grid;
            grid-template-columns: 44px 1fr 42px;
            align-items: center;
            gap: 8px;
            font-size: 12px;
            color: var(--secondary-text-color);
          }
          .slider-row input[type='range'] { width: 100%; accent-color: var(--primary-color); }
          .slider-row .val { text-align: right; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
        </style>
        <ha-card>
          ${bannerHtml}
          <div class="header">
            <div class="icon-badge"><ha-icon icon="${meta.icon}"></ha-icon></div>
            <div class="titles">
              <div class="title">${this._escape(this._config.title)}</div>
              <div class="subtitle">${this._escape(meta.label)} · ${previewActive ? '미리보기 중' : mode === 'auto' ? '자동' : '수동'}</div>
            </div>
            <div class="actions">
              <button class="pill ${mode === 'auto' && !previewActive ? 'active' : ''}" data-action="set-auto">자동</button>
              <button class="pill ${mode === 'off' && !previewActive ? 'active' : ''}" data-action="set-off">끄기</button>
              ${
                this._config.layout === 'compact'
                  ? `<button class="pill" data-action="toggle-expand" aria-label="Toggle details">
                       <ha-icon icon="${this._expanded ? 'mdi:chevron-up' : 'mdi:chevron-down'}"></ha-icon>
                     </button>`
                  : ''
              }
            </div>
          </div>
          ${fullHtml}
        </ha-card>
      `;

      const sr = this.shadowRoot;
      sr.querySelector('[data-action="set-auto"]')?.addEventListener('click', () => this._setMode('auto'));
      sr.querySelector('[data-action="set-off"]')?.addEventListener('click', () => this._setMode('off'));
      sr.querySelector('[data-action="toggle-expand"]')?.addEventListener('click', () => {
        this._expanded = !this._expanded;
        this._renderSig = '';
        this._render();
      });
      sr.querySelector('[data-action="toggle-preview-mode"]')?.addEventListener('click', () => {
        this._previewMode = !this._previewMode;
        this._renderSig = '';
        this._render();
      });
      sr.querySelector('[data-action="cancel-preview"]')?.addEventListener('click', () => this._cancelPreview());

      sr.querySelectorAll('[data-effect]').forEach((btn) => {
        btn.addEventListener('click', () => this._selectEffectChip(btn.getAttribute('data-effect')));
      });
      sr.querySelectorAll('input[data-num]').forEach((inp) => {
        const eid = inp.getAttribute('data-num');
        const valEl = inp.parentElement?.querySelector('.val');
        inp.addEventListener('input', () => {
          const v = parseFloat(inp.value);
          if (valEl) {
            valEl.textContent = eid === OPACITY_ENTITY ? `${Math.round(v * 100)}%` : `${v.toFixed(1)}×`;
          }
        });
        inp.addEventListener('change', () => this._setNumber(eid, inp.value));
      });
    }

    _escape(str) {
      return String(str).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      }[ch]));
    }
  }

  class WeatherOverlayCardEditor extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._config = {};
    }

    setConfig(config) {
      this._config = { ...config };
      this._render();
    }

    _emit(patch) {
      this._config = { ...this._config, ...patch };
      this.dispatchEvent(new CustomEvent('config-changed', {
        detail: { config: { ...this._config } },
        bubbles: true,
        composed: true,
      }));
    }

    _render() {
      const layout = this._config.layout === 'full' ? 'full' : 'compact';
      const title = this._config.title || 'Weather Overlay';
      const previewMinutes = this._config.preview_minutes || 5;
      const showSliders = this._config.show_sliders !== false;

      this.shadowRoot.innerHTML = `
        <style>
          .grid { display: flex; flex-direction: column; gap: 10px; padding: 6px 0; }
          label { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 13px; }
          input[type='text'], input[type='number'], select {
            padding: 6px 8px;
            border-radius: 6px;
            border: 1px solid var(--divider-color, #ccc);
            background: var(--card-background-color, #fff);
            color: var(--primary-text-color, #000);
          }
        </style>
        <div class="grid">
          <label><span>Title</span><input type="text" data-k="title" value="${String(title).replace(/"/g, '&quot;')}" /></label>
          <label><span>Layout</span>
            <select data-k="layout">
              <option value="compact" ${layout === 'compact' ? 'selected' : ''}>compact</option>
              <option value="full" ${layout === 'full' ? 'selected' : ''}>full</option>
            </select>
          </label>
          <label><span>Preview minutes</span><input type="number" min="1" max="60" data-k="preview_minutes" value="${previewMinutes}" /></label>
          <label><span>Show sliders</span><input type="checkbox" data-k="show_sliders" ${showSliders ? 'checked' : ''} /></label>
        </div>
      `;
      this.shadowRoot.querySelector('[data-k="title"]')?.addEventListener('change', (e) => this._emit({ title: e.target.value }));
      this.shadowRoot.querySelector('[data-k="layout"]')?.addEventListener('change', (e) => this._emit({ layout: e.target.value }));
      this.shadowRoot.querySelector('[data-k="preview_minutes"]')?.addEventListener('change', (e) => this._emit({ preview_minutes: Number(e.target.value) || 5 }));
      this.shadowRoot.querySelector('[data-k="show_sliders"]')?.addEventListener('change', (e) => this._emit({ show_sliders: e.target.checked }));
    }
  }

  if (!customElements.get('weather-overlay-card')) {
    customElements.define('weather-overlay-card', WeatherOverlayCard);
  }
  if (!customElements.get('weather-overlay-card-editor')) {
    customElements.define('weather-overlay-card-editor', WeatherOverlayCardEditor);
  }

  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === 'weather-overlay-card')) {
    window.customCards.push({
      type: 'weather-overlay-card',
      name: 'Weather Overlay Card',
      description: 'Control, preview, and tune the full-screen Weather Overlay effect.',
      preview: true,
    });
  }
})();
