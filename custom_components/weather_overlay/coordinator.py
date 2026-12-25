"""Coordinator managing Weather Overlay state, auto-detection, and previews."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
    async_track_time_change,
)
from homeassistant.util import dt as dt_util

from .const import (
    CONF_ALLOWED_DASHBOARDS,
    CONF_ALLOWED_USERS,
    CONF_CALENDAR_ENTITY,
    CONF_CHERRY_BLOSSOM_DATES,
    CONF_DEFAULT_DENSITY,
    CONF_DEFAULT_OPACITY,
    CONF_DEFAULT_SPEED,
    CONF_DISABLE_ON_MOBILE,
    CONF_ENABLE_CLEAR_NIGHT,
    CONF_ENABLE_SUNNY,
    CONF_EXCLUDED_DASHBOARDS,
    CONF_FALLBACK_WEATHER_ENTITY,
    CONF_QUIET_END,
    CONF_QUIET_HOURS_ENABLED,
    CONF_QUIET_START,
    CONF_RESPECT_REDUCED_MOTION,
    CONF_SNOW_DATES,
    CONF_WEATHER_ENTITY,
    CONF_WIND_SENSOR,
    CONF_WIND_THRESHOLD,
    DEFAULT_ALLOWED_DASHBOARDS,
    DEFAULT_ALLOWED_USERS,
    DEFAULT_CHERRY_BLOSSOM_DATES,
    DEFAULT_DENSITY,
    DEFAULT_DISABLE_ON_MOBILE,
    DEFAULT_ENABLE_CLEAR_NIGHT,
    DEFAULT_ENABLE_SUNNY,
    DEFAULT_EXCLUDED_DASHBOARDS,
    DEFAULT_OPACITY,
    DEFAULT_QUIET_END,
    DEFAULT_QUIET_HOURS_ENABLED,
    DEFAULT_QUIET_START,
    DEFAULT_RESPECT_REDUCED_MOTION,
    DEFAULT_SNOW_DATES,
    DEFAULT_SPEED,
    DEFAULT_WIND_THRESHOLD,
    EFFECTS,
    MODE_OPTIONS,
    combine_with_wind,
    is_in_quiet_hours,
    match_calendar_summary,
    matches_date_spec,
    parse_dashboard_list,
)


class WeatherOverlayCoordinator:
    """Central runtime coordinator for a Weather Overlay config entry."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry

        opts = entry.options
        self.mode: str = "auto"
        self.density: float = float(opts.get(CONF_DEFAULT_DENSITY, DEFAULT_DENSITY))
        self.speed: float = float(opts.get(CONF_DEFAULT_SPEED, DEFAULT_SPEED))
        self.opacity: float = float(opts.get(CONF_DEFAULT_OPACITY, DEFAULT_OPACITY))

        self.preview_effect: str | None = None
        self.preview_until: datetime | None = None
        self.calendar_effect: str | None = None
        self.active_effect: str = "off"

        self._listeners: list[Callable[[], None]] = []
        self._unsubs: list[CALLBACK_TYPE] = []
        self._preview_unsub: CALLBACK_TYPE | None = None

    @callback
    def add_listener(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Subscribe to active effect / attribute changes."""
        self._listeners.append(listener)

        def _remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return _remove

    @callback
    def _notify(self) -> None:
        for listener in list(self._listeners):
            listener()

    def _resolved_weather_entity(self) -> str | None:
        configured = self.entry.options.get(CONF_WEATHER_ENTITY)
        if configured:
            return str(configured)
        candidates = sorted(self.hass.states.async_entity_ids("weather"))
        return candidates[0] if candidates else None

    def _compute_calendar_effect(self) -> str | None:
        cal_id = self.entry.options.get(CONF_CALENDAR_ENTITY)
        if not cal_id:
            return None
        state = self.hass.states.get(str(cal_id))
        if state is None or state.state != "on":
            return None
        summary = state.attributes.get("message") or state.attributes.get("friendly_name")
        return match_calendar_summary(summary)

    def _compute_active_effect(self) -> str:
        opts = self.entry.options
        now_dt = dt_util.now()

        # 1. Active timed preview overrides everything
        if self.preview_effect and self.preview_until:
            if now_dt < self.preview_until:
                return self.preview_effect
            self.preview_effect = None
            self.preview_until = None

        # 2. Manual mode (anything other than 'auto')
        if self.mode != "auto":
            return self.mode if self.mode in EFFECTS else "off"

        # 3. Quiet hours apply ONLY in auto mode with no active preview
        if opts.get(CONF_QUIET_HOURS_ENABLED, DEFAULT_QUIET_HOURS_ENABLED):
            if is_in_quiet_hours(
                now_dt.time(),
                opts.get(CONF_QUIET_START, DEFAULT_QUIET_START),
                opts.get(CONF_QUIET_END, DEFAULT_QUIET_END),
            ):
                return "off"

        # 4. Determine weather state & wind
        primary = self._resolved_weather_entity()
        w_state = None
        if primary:
            st = self.hass.states.get(primary)
            if st and st.state not in ("unknown", "unavailable", ""):
                w_state = st.state

        if w_state is None:
            fb = opts.get(CONF_FALLBACK_WEATHER_ENTITY)
            if fb:
                st = self.hass.states.get(str(fb))
                if st and st.state not in ("unknown", "unavailable", ""):
                    w_state = st.state

        wind_sensor = opts.get(CONF_WIND_SENSOR)
        threshold = float(opts.get(CONF_WIND_THRESHOLD, DEFAULT_WIND_THRESHOLD))
        gust = 0.0
        if wind_sensor:
            ws = self.hass.states.get(str(wind_sensor))
            if ws and ws.state not in ("unknown", "unavailable", ""):
                try:
                    gust = float(ws.state)
                except ValueError:
                    gust = 0.0

        is_windy = (bool(wind_sensor) and gust > threshold) or (
            w_state in ("windy", "windy-variant")
        )

        # 5. Dates & Calendar priority
        today_mmdd = now_dt.strftime("%m-%d")
        self.calendar_effect = self._compute_calendar_effect()

        if matches_date_spec(today_mmdd, opts.get(CONF_SNOW_DATES, DEFAULT_SNOW_DATES)):
            base = "snow"
        elif matches_date_spec(
            today_mmdd,
            opts.get(CONF_CHERRY_BLOSSOM_DATES, DEFAULT_CHERRY_BLOSSOM_DATES),
        ):
            base = "cherry_blossom"
        elif self.calendar_effect:
            base = self.calendar_effect
        elif w_state == "snowy":
            base = "snow"
        elif w_state == "snowy-rainy":
            base = "sleet"
        elif w_state == "lightning-rainy":
            base = "thunderstorm"
        elif w_state == "lightning":
            base = "lightning"
        elif w_state == "pouring":
            base = "pouring"
        elif w_state == "rainy":
            base = "rain"
        elif w_state == "hail":
            base = "hail"
        elif w_state == "fog":
            base = "fog"
        elif w_state == "clear-night" and opts.get(
            CONF_ENABLE_CLEAR_NIGHT, DEFAULT_ENABLE_CLEAR_NIGHT
        ):
            base = "clear_night"
        elif w_state == "sunny" and opts.get(CONF_ENABLE_SUNNY, DEFAULT_ENABLE_SUNNY):
            sun_st = self.hass.states.get("sun.sun")
            base = "sunny" if (sun_st is None or sun_st.state == "above_horizon") else "off"
        else:
            base = "off"

        return combine_with_wind(base, is_windy)

    @callback
    def recalculate(self, *_args: Any) -> None:
        """Recompute active effect and notify listeners."""
        self.active_effect = self._compute_active_effect()
        self._notify()

    @callback
    def set_mode(self, mode: str) -> None:
        """Set manual/auto mode and cancel any active preview."""
        if mode not in MODE_OPTIONS:
            return
        self._clear_preview_timer()
        self.preview_effect = None
        self.preview_until = None
        self.mode = mode
        self.recalculate()

    @callback
    def set_visual(
        self,
        *,
        density: float | None = None,
        speed: float | None = None,
        opacity: float | None = None,
    ) -> None:
        """Update live visual tuning values."""
        if density is not None:
            self.density = round(max(0.3, min(2.0, float(density))), 2)
        if speed is not None:
            self.speed = round(max(0.4, min(2.0, float(speed))), 2)
        if opacity is not None:
            self.opacity = round(max(0.2, min(1.0, float(opacity))), 2)
        self._notify()

    @callback
    def _clear_preview_timer(self) -> None:
        if self._preview_unsub is not None:
            self._preview_unsub()
            self._preview_unsub = None

    async def async_start_preview(
        self, effect: str, duration_minutes: float = 5.0
    ) -> None:
        """Temporarily preview an effect, then automatically revert."""
        if effect not in EFFECTS:
            return
        self._clear_preview_timer()
        dur = max(0.5, min(60.0, float(duration_minutes)))
        self.preview_effect = effect
        self.preview_until = dt_util.now() + timedelta(minutes=dur)

        @callback
        def _on_expire(_now: datetime) -> None:
            self._preview_unsub = None
            self.preview_effect = None
            self.preview_until = None
            self.recalculate()

        self._preview_unsub = async_call_later(
            self.hass, dur * 60.0, _on_expire
        )
        self.recalculate()

    async def async_cancel_preview(self) -> None:
        """Cancel any active timed preview immediately."""
        self._clear_preview_timer()
        self.preview_effect = None
        self.preview_until = None
        self.recalculate()

    def get_sensor_attributes(self) -> dict[str, Any]:
        """Return attributes exposed on sensor.weather_overlay_active_effect."""
        opts = self.entry.options
        allowed_users = opts.get(CONF_ALLOWED_USERS, DEFAULT_ALLOWED_USERS)
        if not isinstance(allowed_users, list):
            allowed_users = []

        return {
            "mode": self.mode,
            "weather_entity": self._resolved_weather_entity(),
            "preview_active": self.preview_effect is not None and self.preview_until is not None,
            "preview_until": self.preview_until.isoformat() if self.preview_until else None,
            "calendar_effect": self.calendar_effect,
            "density": self.density,
            "speed": self.speed,
            "opacity": self.opacity,
            CONF_ALLOWED_USERS: [str(u) for u in allowed_users if u],
            CONF_ALLOWED_DASHBOARDS: parse_dashboard_list(
                opts.get(CONF_ALLOWED_DASHBOARDS, DEFAULT_ALLOWED_DASHBOARDS)
            ),
            CONF_EXCLUDED_DASHBOARDS: parse_dashboard_list(
                opts.get(CONF_EXCLUDED_DASHBOARDS, DEFAULT_EXCLUDED_DASHBOARDS)
            ),
            CONF_DISABLE_ON_MOBILE: bool(
                opts.get(CONF_DISABLE_ON_MOBILE, DEFAULT_DISABLE_ON_MOBILE)
            ),
            CONF_RESPECT_REDUCED_MOTION: bool(
                opts.get(CONF_RESPECT_REDUCED_MOTION, DEFAULT_RESPECT_REDUCED_MOTION)
            ),
        }

    async def async_start(self) -> None:
        """Subscribe to tracked entities and periodic tick."""
        opts = self.entry.options
        tracked: list[str] = ["sun.sun"]
        for eid in (
            self._resolved_weather_entity(),
            opts.get(CONF_FALLBACK_WEATHER_ENTITY),
            opts.get(CONF_WIND_SENSOR),
            opts.get(CONF_CALENDAR_ENTITY),
        ):
            if eid and str(eid) not in tracked:
                tracked.append(str(eid))

        @callback
        def _on_state_change(_event: Event) -> None:
            self.recalculate()

        self._unsubs.append(
            async_track_state_change_event(self.hass, tracked, _on_state_change)
        )
        # Minute tick handles midnight date rollover & quiet hours cleanly
        self._unsubs.append(
            async_track_time_change(self.hass, self.recalculate, second=5)
        )
        self.recalculate()

    async def async_stop(self) -> None:
        """Unsubscribe all listeners and timers."""
        self._clear_preview_timer()
        while self._unsubs:
            unsub = self._unsubs.pop()
            unsub()
        self._listeners.clear()
