---
title: Weather Overlay Automation Guide
---

# Weather Overlay — Automation & Customization Guide

> Full-screen dynamic weather & seasonal canvas overlay for Home Assistant (`select.weather_overlay_effect`).  
> [GitHub Repository](https://github.com/nwhur/ha-weather-overlay) · [Blueprint YAML](https://github.com/nwhur/ha-weather-overlay/blob/main/blueprints/automation/weather_overlay_auto.yaml)

---

## Quick Start (Blueprint)

Use the included blueprint (`weather_overlay_auto.yaml`) to automatically drive `select.weather_overlay_effect` from:

- Primary (and optional fallback) `weather.*` entity
- Optional wind/gust sensor threshold (triggers `<effect>_windy` when overlapping with snow, rain, sleet, pouring, thunderstorm, lightning, fog, hail, or cherry blossoms)
- Holiday snow dates (default: `12-25, 01-01`)
- Spring cherry blossom dates (supports single dates `04-05` and ranges `04-01~04-15`)
- Optional `input_boolean` pause switch so you can preview effects manually without the blueprint overwriting your choice

---

## Copy-Paste Automation Recipes

### 1. Spring Cherry Blossom Season (`04-01` ~ `04-15`)

```yaml
alias: Weather Overlay - Cherry Blossom Season
mode: single
triggers:
  - trigger: time
    at: "08:00:00"
  - trigger: homeassistant
    event: start
conditions:
  - condition: template
    value_template: "{{ '04-01' <= now().strftime('%m-%d') <= '04-15' }}"
actions:
  - action: select.select_option
    target:
      entity_id: select.weather_overlay_effect
    data:
      option: cherry_blossom
```

> Tip: If you use the blueprint, just set **Cherry blossom dates** to `04-01~04-15` — it will even switch to `cherry_blossom_windy` automatically when strong wind hits!

### 2. Custom Holiday / Birthday Snow

```yaml
alias: Weather Overlay - Holiday Snow
mode: single
triggers:
  - trigger: time
    at: "00:00:05"
  - trigger: homeassistant
    event: start
conditions:
  - condition: template
    value_template: "{{ now().strftime('%m-%d') in ['12-25', '01-01'] }}"
actions:
  - action: select.select_option
    target:
      entity_id: select.weather_overlay_effect
    data:
      option: snow
```

### 3. Nighttime Auto-Off (Save Wall-Tablet Battery / Avoid Distraction)

```yaml
alias: Weather Overlay - Turn Off at Night
mode: single
triggers:
  - trigger: time
    at: "23:30:00"
actions:
  - action: select.select_option
    target:
      entity_id: select.weather_overlay_effect
    data:
      option: "off"
```

### 4. Manual Preview Dashboard Card

```yaml
type: entities
title: Weather Overlay Control
entities:
  - entity: select.weather_overlay_effect
    name: Active Effect
  - entity: input_boolean.weather_overlay_pause # optional pause helper
    name: Pause Auto Sync
```

---

## Display & Filtering Options

Open **Settings → Devices & Services → Weather Overlay → Configure**:

- **Allowed users**: Select specific HA user accounts (leave empty for everyone).
- **Allowed dashboard paths**: Comma-separated URL prefixes (e.g. `lovelace, home-dashboard`). Leave empty to allow all dashboards.
- **Excluded dashboard paths**: Comma-separated URL prefixes (default: `config, developer-tools`).
- **Effect intensity**: `low` (0.6×), `normal` (1.0×), or `high` (1.4×).
- **Disable on mobile**: Automatically hides the overlay on narrow screens (`< 768px`) or touch-primary devices.
- **Respect Reduced Motion**: Automatically softens speed and particle count when the OS Reduced Motion setting is enabled.

---

# 한국어 자동화 가이드

## 블루프린트 빠른 시작
포함된 블루프린트(`weather_overlay_auto.yaml`)를 가져오면 날씨, 강풍 기준, 기념일 눈(`12-25, 01-01`), 봄철 벚꽃 기간(`04-01~04-15`)을 입력 칸에서 간편하게 설정할 수 있습니다.

- **특정 사용자 / 대시보드만 적용**: **설정 → 기기 및 서비스 → Weather Overlay → 구성**에서 허용 사용자와 허용/제외 대시보드 경로를 지정하세요.
- **수동 미리보기 보호**: 선택 옵션인 `pause_entity`(`input_boolean`)를 연결해 두면, 토글이 켜져 있는 동안 자동화가 수동 선택 값을 덮어쓰지 않습니다.
- **강풍 중복 효과**: 강풍 센서 값이 임계치(기본 `40 km/h`)를 넘으면 눈·비·진눈깨비·우박·벚꽃이 바람결 리본과 함께 대각선으로 휘날립니다.
- **원하는 효과 직접 만들기**: `select.select_option` 액션으로 `select.weather_overlay_effect`에 원하는 효과 이름(예: `cherry_blossom`, `snow_windy`, `off`)을 전달하면 언제든 즉시 전환됩니다.
