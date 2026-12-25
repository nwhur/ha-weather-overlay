---
title: Weather Overlay Guide (v2.0.0-beta.1)
---

# Weather Overlay `v2.0.0-beta.1` — User & Automation Guide

> Zero-Config full-screen weather & seasonal overlay for Home Assistant with a built-in dashboard control card, live sliders, calendar support, and quiet hours.  
> [GitHub Repository](https://github.com/nwhur/ha-weather-overlay)

---

## Dashboard Card (`custom:weather-overlay-card`)

### Compact (1-row status + expand)
```yaml
type: custom:weather-overlay-card
layout: compact
title: Weather Overlay
preview_minutes: 5
show_sliders: true
```

### Full (Effect grid + 5-min preview + live sliders)
```yaml
type: custom:weather-overlay-card
layout: full
title: Weather Overlay
preview_minutes: 5
show_sliders: true
```

> If Home Assistant **Labs → Winter mode** is enabled, the card automatically displays a warning banner with a shortcut to `/config/labs`.

---

## Built-in Automation vs. Custom Automations

In `v2.0.0-beta.1`, weather, wind-overlap, holiday snow (`12-25, 01-01`), cherry blossom ranges (`04-01~04-15`), calendar matching, and quiet hours are **all built directly into the integration Options UI**.

You can still drive or override the overlay from any custom automation using the native entities and services:

### Preview an Effect for 5 Minutes
```yaml
action: weather_overlay.preview
data:
  effect: cherry_blossom_windy
  duration_minutes: 5
```

### Dim Opacity Automatically at Night
```yaml
alias: Weather Overlay - Dim at Night
triggers:
  - trigger: time
    at: "22:00:00"
actions:
  - action: number.set_value
    target:
      entity_id: number.weather_overlay_opacity
    data:
      value: 0.5
```

### Calendar Event Tags
Connect any `calendar.*` entity in **Configure → Holiday Dates & Calendar**:
- Keyword match: `눈` / `snow` / `크리스마스` / `christmas` → `snow`, `벚꽃` / `cherry` / `sakura` → `cherry_blossom`, `비` / `rain` → `rain`
- Explicit tag anywhere in the event title: `[overlay:thunderstorm_windy]`, `[overlay:cherry_blossom]`, etc.

---

## 한국어 안내

- **Zero-Config 설치**: 통합구성요소 추가 클릭 한 번으로 첫 번째 `weather.*` 엔티티를 자동 감지해 `auto` 모드로 시작합니다.
- **4단계 메뉴형 설정**: **날씨 & 강풍 연동 / 기념일 & 캘린더 / 표시 범위 & 야간 자동 OFF / 비주얼 기본값** 메뉴에서 모든 옵션을 직관적으로 바꿀 수 있습니다.
- **야간 자동 OFF**: `auto` 모드일 때만 작동하므로 밤에도 카드에서 수동으로 효과를 미리볼 수 있습니다.
- **실시간 튜닝**: `number.weather_overlay_density` / `speed` / `opacity` 슬라이더로 즉시 조정하거나 자동화에서 시간대별로 값을 바꿀 수 있습니다.
- **선택용 블루프린트**: 기존처럼 별도 블루프린트를 쓰고 싶다면 [`blueprints/automation/weather_overlay_auto.yaml`](https://github.com/nwhur/ha-weather-overlay/blob/main/blueprints/automation/weather_overlay_auto.yaml)도 그대로 포함되어 있습니다.
