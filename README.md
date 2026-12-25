# Weather Overlay for Home Assistant

Full-screen, lightweight HTML5 Canvas weather & seasonal effects for Home Assistant — **zero external dependencies**, automatic dark/light adaptation, per-user & per-dashboard filtering, wind-blown composite precipitation, and spring cherry blossoms.

[한국어 README](README.ko.md) · [Automation & Customization Guide (Docs)](https://nwhur.github.io/ha-weather-overlay/)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=nwhur&repository=ha-weather-overlay&category=integration)
[![Open your Home Assistant instance and show the blueprint import dialog with a specific blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fnwhur%2Fha-weather-overlay%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fweather_overlay_auto.yaml)

## Features

- **Single selector entity** (`select.weather_overlay_effect`) — control or preview all **22 effects** from automations, scripts, or dashboard cards.
- **Zero manual resource registration** — automatically serves and loads `/weather_overlay/weather-overlay.js`.
- **Automatic wind overlap** — when wind exceeds your threshold during snow, rain, sleet, pouring, thunderstorm, lightning, fog, hail, or cherry blossoms, particles physically blow diagonally alongside wind ribbons (`<effect>_windy`).
- **Cherry blossom season effect** (`cherry_blossom` & `cherry_blossom_windy`) — notched tumbling pink petals for spring.
- **Smart filtering options (UI)** — choose allowed users, allowed/excluded dashboard URL paths, effect intensity (`low` / `normal` / `high`), disable on mobile, and honor `prefers-reduced-motion`.
- **Battery friendly** — completely stops `requestAnimationFrame` when set to `off` or when the browser tab is hidden.

## Installation

### 1. Install the Integration via HACS
1. Open **HACS → Integrations → ⋮ → Custom repositories**.
2. Add `https://github.com/nwhur/ha-weather-overlay` with category **Integration**.
3. Download **Weather Overlay** and restart Home Assistant.
4. Go to **Settings → Devices & Services → Add Integration → Weather Overlay**.
5. Configure your optional display filters (or leave defaults to show everywhere).

### 2. Import the Automation Blueprint (Optional)
Click the **Import Blueprint** badge above, or import:
```text
https://github.com/nwhur/ha-weather-overlay/blob/main/blueprints/automation/weather_overlay_auto.yaml
```
Select your `select.weather_overlay_effect`, your `weather.*` entity, optional wind/gust sensor, and seasonal dates (defaults: snow on `12-25, 01-01`).

## Supported Effects (22)

| Effect | Description | Wind-Overlap Variant |
|---|---|---|
| `off` | Disabled (loop stopped) | — |
| `snow` | Multi-depth drifting snowflakes | `snow_windy` |
| `sleet` | Mixed snowflakes and cold rain streaks | `sleet_windy` |
| `rain` | Slanted rain streaks with bottom splashes | `rain_windy` |
| `pouring` | Dense heavy rain with splashes & lower mist | `pouring_windy` |
| `thunderstorm` | Heavy rain + branching lightning + soft flash | `thunderstorm_windy` |
| `lightning` | Dry forked lightning + upper sky glow | `lightning_windy` |
| `fog` | Four layered translucent drifting fog banks | `fog_windy` |
| `hail` | Fast icy pellets with bottom bounce | `hail_windy` |
| `windy` | Curved translucent wind ribbons & specks | — |
| `cherry_blossom` | Tumbling notched pink cherry blossom petals | `cherry_blossom_windy` |
| `clear_night` | Twinkling stars & occasional shooting star | — |
| `sunny` | Subtle warm golden corner sunbeam glow | — |

## Integration Options

Open **Settings → Devices & Services → Weather Overlay → Configure**:

| Option | Default | Behavior |
|---|---|---|
| Allowed users | *(empty = all)* | Only render for selected HA user accounts |
| Allowed dashboard paths | *(empty = all)* | Comma-separated URL prefixes, e.g. `lovelace, home` |
| Excluded dashboard paths | `config, developer-tools` | Hide overlay on specific sections |
| Effect intensity | `normal` | Particle density: `low` (0.6×), `normal` (1.0×), `high` (1.4×) |
| Disable on mobile | `false` | Hide on narrow screens (`< 768px`) or touch pointers |
| Respect Reduced Motion | `true` | Slow/reduce motion when OS reduced-motion is enabled |

## Automation Guide & Recipes

See the full [GitHub Pages Automation Guide](https://nwhur.github.io/ha-weather-overlay/) for ready-to-paste examples including spring cherry blossom schedules, custom holidays, nighttime auto-off, and dashboard preview cards.

## License

[MIT](LICENSE)
