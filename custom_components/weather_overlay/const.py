"""Constants for the Weather Overlay integration."""

DOMAIN = "weather_overlay"
VERSION = "1.0.0"
STATIC_URL_PATH = "/weather_overlay"

EFFECTS: list[str] = [
    "off",
    "snow",
    "snow_windy",
    "sleet",
    "sleet_windy",
    "rain",
    "rain_windy",
    "pouring",
    "pouring_windy",
    "thunderstorm",
    "thunderstorm_windy",
    "lightning",
    "lightning_windy",
    "fog",
    "fog_windy",
    "hail",
    "hail_windy",
    "windy",
    "cherry_blossom",
    "cherry_blossom_windy",
    "clear_night",
    "sunny",
]

CONF_ALLOWED_USERS = "allowed_users"
CONF_ALLOWED_DASHBOARDS = "allowed_dashboards"
CONF_EXCLUDED_DASHBOARDS = "excluded_dashboards"
CONF_INTENSITY = "intensity"
CONF_DISABLE_ON_MOBILE = "disable_on_mobile"
CONF_RESPECT_REDUCED_MOTION = "respect_reduced_motion"

INTENSITY_OPTIONS: list[str] = ["low", "normal", "high"]

DEFAULT_ALLOWED_USERS: list[str] = []
DEFAULT_ALLOWED_DASHBOARDS = ""
DEFAULT_EXCLUDED_DASHBOARDS = "config, developer-tools"
DEFAULT_INTENSITY = "normal"
DEFAULT_DISABLE_ON_MOBILE = False
DEFAULT_RESPECT_REDUCED_MOTION = True


def parse_dashboard_list(raw: str | list[str] | None) -> list[str]:
    """Normalize comma-separated dashboard URL path prefixes."""
    if raw is None:
        return []
    items = raw if isinstance(raw, list) else raw.split(",")
    normalized: list[str] = []
    for item in items:
        cleaned = str(item).strip().strip("/").lower()
        if cleaned and cleaned not in normalized:
            normalized.append(cleaned)
    return normalized
