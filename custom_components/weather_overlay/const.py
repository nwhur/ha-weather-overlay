"""Constants and pure helpers for the Weather Overlay integration."""

from __future__ import annotations

import re
from datetime import time

DOMAIN = "weather_overlay"
VERSION = "2.0.0-beta.1"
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

MODE_OPTIONS: list[str] = ["auto", *EFFECTS]

# Weather & Wind options
CONF_WEATHER_ENTITY = "weather_entity"
CONF_FALLBACK_WEATHER_ENTITY = "fallback_weather_entity"
CONF_WIND_SENSOR = "wind_sensor"
CONF_WIND_THRESHOLD = "wind_threshold"
CONF_ENABLE_SUNNY = "enable_sunny"
CONF_ENABLE_CLEAR_NIGHT = "enable_clear_night"

# Dates & Calendar options
CONF_SNOW_DATES = "snow_dates"
CONF_CHERRY_BLOSSOM_DATES = "cherry_blossom_dates"
CONF_CALENDAR_ENTITY = "calendar_entity"

# Scope & Quiet Hours options
CONF_ALLOWED_USERS = "allowed_users"
CONF_ALLOWED_DASHBOARDS = "allowed_dashboards"
CONF_EXCLUDED_DASHBOARDS = "excluded_dashboards"
CONF_DISABLE_ON_MOBILE = "disable_on_mobile"
CONF_RESPECT_REDUCED_MOTION = "respect_reduced_motion"
CONF_QUIET_HOURS_ENABLED = "quiet_hours_enabled"
CONF_QUIET_START = "quiet_start"
CONF_QUIET_END = "quiet_end"

# Visual defaults
CONF_DEFAULT_DENSITY = "default_density"
CONF_DEFAULT_SPEED = "default_speed"
CONF_DEFAULT_OPACITY = "default_opacity"

# Defaults (NO personal dates!)
DEFAULT_WIND_THRESHOLD = 40.0
DEFAULT_ENABLE_SUNNY = True
DEFAULT_ENABLE_CLEAR_NIGHT = True
DEFAULT_SNOW_DATES = "12-25, 01-01"
DEFAULT_CHERRY_BLOSSOM_DATES = ""
DEFAULT_ALLOWED_USERS: list[str] = []
DEFAULT_ALLOWED_DASHBOARDS = ""
DEFAULT_EXCLUDED_DASHBOARDS = "config, developer-tools"
DEFAULT_DISABLE_ON_MOBILE = False
DEFAULT_RESPECT_REDUCED_MOTION = True
DEFAULT_QUIET_HOURS_ENABLED = False
DEFAULT_QUIET_START = "23:00:00"
DEFAULT_QUIET_END = "07:00:00"
DEFAULT_DENSITY = 1.0
DEFAULT_SPEED = 1.0
DEFAULT_OPACITY = 1.0

# Services
SERVICE_PREVIEW = "preview"
SERVICE_CANCEL_PREVIEW = "cancel_preview"
ATTR_EFFECT = "effect"
ATTR_DURATION_MINUTES = "duration_minutes"

_TAG_RE = re.compile(r"\[overlay:([a-z_]+)\]", re.IGNORECASE)
_WINDY_BASES = {
    "snow",
    "sleet",
    "rain",
    "pouring",
    "thunderstorm",
    "lightning",
    "fog",
    "hail",
    "cherry_blossom",
}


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


def matches_date_spec(today_mmdd: str, spec: str | None) -> bool:
    """Return True if MM-DD matches comma-separated dates or MM-DD~MM-DD ranges."""
    if not spec:
        return False
    for raw in str(spec).split(","):
        tok = raw.strip()
        if not tok:
            continue
        if "~" in tok:
            parts = tok.split("~", 1)
            start, end = parts[0].strip(), parts[1].strip()
            if not start or not end:
                continue
            if start <= end:
                if start <= today_mmdd <= end:
                    return True
            else:
                # Year-wrapping range (e.g., 12-20~01-05)
                if today_mmdd >= start or today_mmdd <= end:
                    return True
        elif tok == today_mmdd:
            return True
    return False


def _parse_time_str(raw: str | time | None, fallback: time) -> time:
    if isinstance(raw, time):
        return raw
    if not raw or not isinstance(raw, str):
        return fallback
    parts = raw.strip().split(":")
    try:
        hour = int(parts[0])
        minute = int(parts[1]) if len(parts) > 1 else 0
        second = int(parts[2]) if len(parts) > 2 else 0
        return time(hour=hour % 24, minute=minute % 60, second=second % 60)
    except (ValueError, IndexError):
        return fallback


def is_in_quiet_hours(
    now_t: time, start_str: str | time | None, end_str: str | time | None
) -> bool:
    """Return True if now_t falls within [start, end), supporting overnight spans."""
    start = _parse_time_str(start_str, time(23, 0))
    end = _parse_time_str(end_str, time(7, 0))
    if start == end:
        return False
    if start < end:
        return start <= now_t < end
    return now_t >= start or now_t < end


def match_calendar_summary(summary: str | None) -> str | None:
    """Extract an overlay effect from a calendar event summary."""
    if not summary:
        return None
    text = str(summary).strip()
    if not text:
        return None

    tag_match = _TAG_RE.search(text)
    if tag_match:
        candidate = tag_match.group(1).lower()
        if candidate in EFFECTS:
            return candidate

    lower = text.lower()
    if any(k in lower for k in ("눈", "snow", "크리스마스", "christmas", "xmas")):
        return "snow"
    if any(k in lower for k in ("벚꽃", "cherry", "sakura", "blossom")):
        return "cherry_blossom"
    if any(k in lower for k in ("비", "rain")):
        return "rain"
    return None


def combine_with_wind(base: str, is_windy: bool) -> str:
    """Combine a base weather effect with strong wind."""
    if not is_windy:
        return base
    if base in _WINDY_BASES:
        return f"{base}_windy"
    if base in ("off", "sunny", "clear_night"):
        return "windy"
    return base
