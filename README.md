<p align="center">
  <img src="custom_components/weather_overlay/brand/icon@2x.png" width="128" alt="Weather Overlay" />
</p>

# Weather Overlay for Home Assistant (`v2.0.0-beta.1`)

Full-screen, lightweight HTML5 Canvas weather & seasonal effects for Home Assistant — **Zero-Config setup**, built-in weather/wind/holiday/calendar automation, a native dashboard control card (`custom:weather-overlay-card`), and live sliders for density, speed, and opacity.

[한국어 README](README.ko.md) · [Automation & Customization Guide (Docs)](https://github.com/nwhur/ha-weather-overlay/blob/main/docs/index.md)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=nwhur&repository=ha-weather-overlay&category=integration)

> **Heads up:** If Home Assistant **Labs → Winter mode** is enabled, disable it so native snowflakes don't overlap with this overlay. The included dashboard card automatically detects this and shows a warning banner.

## What's New in `v2.0.0-beta.1`

- **Zero-Config onboarding** — automatically detects your first `weather.*` entity and starts in `auto` mode.
- **5 native HA entities** — no manual template sensors or helpers required.
- **4-menu Options UI** — *Weather & Wind*, *Holiday Dates & Calendar*, *Display Scope & Quiet Hours*, and *Visual Defaults*.
- **Dashboard control card (`custom:weather-overlay-card`)** — `compact` & `full` layouts, 5-minute preview mode, live sliders, and visual card editor.
- **Calendar integration** — reacts to event summary keywords (`snow`, `cherry`, `rain`, `눈`, `벚꽃`, `비`) or explicit `[overlay:<effect>]` tags.
- **Quiet hours (auto mode only)** — turn effects off overnight while still allowing manual previews at night.
- **Spring cherry blossoms** — `cherry_blossom` & `cherry_blossom_windy`.

## Native Entities

| Entity | Description |
|---|---|
| `select.weather_overlay_mode` | `auto`, `off`, or any of 21 manual effects |
| `sensor.weather_overlay_active_effect` | Final resolved effect rendered on screen + filter attributes |
| `number.weather_overlay_density` | Particle density (`0.3` – `2.0`, default `1.0`) |
| `number.weather_overlay_speed` | Animation speed (`0.4` – `2.0`, default `1.0`) |
| `number.weather_overlay_opacity` | Overall opacity (`0.2` – `1.0`, default `1.0`) |

## Services

- `weather_overlay.preview` (`effect`, `duration_minutes: 5`) — temporarily preview an effect and automatically revert afterward.
- `weather_overlay.cancel_preview` — end an active preview immediately.

## Dashboard Card

Add `custom:weather-overlay-card` via the visual card picker or YAML:

```yaml
type: custom:weather-overlay-card
layout: compact        # or 'full'
title: Weather Overlay
preview_minutes: 5
show_sliders: true
```

## Installation (HACS Beta)

1. Open **HACS → Integrations → ⋮ → Custom repositories**.
2. Add `https://github.com/nwhur/ha-weather-overlay` (category: **Integration**).
3. Download **Weather Overlay** (enable *Show beta versions* to install `v2.0.0-beta.1`) and restart Home Assistant.
4. Go to **Settings → Devices & Services → Add Integration → Weather Overlay**.
5. To customize anything, click **Configure** on the integration entry.

## Supported Effects (22)

| Effect | Description | Wind-Overlap Variant |
|---|---|---|
| `off` | Disabled (animation loop stopped) | — |
| `snow` | Multi-depth drifting snowflakes | `snow_windy` |
| `sleet` | Mixed snowflakes & cold rain | `sleet_windy` |
| `rain` | Slanted rain streaks + splashes | `rain_windy` |
| `pouring` | Heavy rain + splashes + lower mist | `pouring_windy` |
| `thunderstorm` | Heavy rain + forked lightning | `thunderstorm_windy` |
| `lightning` | Dry lightning + sky glow | `lightning_windy` |
| `fog` | Layered drifting fog banks | `fog_windy` |
| `hail` | Fast icy pellets with bounce | `hail_windy` |
| `windy` | Translucent wind ribbons & specks | — |
| `cherry_blossom` | Tumbling notched pink petals | `cherry_blossom_windy` |
| `clear_night` | Twinkling stars & shooting stars | — |
| `sunny` | Subtle warm corner sunbeam glow | — |

## Documentation & Optional Blueprint

- [GitHub Pages Automation Guide](https://github.com/nwhur/ha-weather-overlay/blob/main/docs/index.md)
- Optional standalone blueprint: [`blueprints/automation/weather_overlay_auto.yaml`](blueprints/automation/weather_overlay_auto.yaml) (not required in v2 since automation is built into the integration!)

## License

[MIT](LICENSE)
