"""Select platform for Weather Overlay."""

from __future__ import annotations

from typing import Any

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from .const import (
    CONF_ALLOWED_DASHBOARDS,
    CONF_ALLOWED_USERS,
    CONF_DISABLE_ON_MOBILE,
    CONF_EXCLUDED_DASHBOARDS,
    CONF_INTENSITY,
    CONF_RESPECT_REDUCED_MOTION,
    DEFAULT_ALLOWED_DASHBOARDS,
    DEFAULT_ALLOWED_USERS,
    DEFAULT_DISABLE_ON_MOBILE,
    DEFAULT_EXCLUDED_DASHBOARDS,
    DEFAULT_INTENSITY,
    DEFAULT_RESPECT_REDUCED_MOTION,
    EFFECTS,
    INTENSITY_OPTIONS,
    parse_dashboard_list,
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up Weather Overlay select entity."""
    async_add_entities([WeatherOverlaySelect(entry)])


class WeatherOverlaySelect(SelectEntity, RestoreEntity):
    """Entity controlling the active full-screen weather overlay effect."""

    _attr_has_entity_name = False
    _attr_name = "Weather Overlay Effect"
    _attr_icon = "mdi:weather-partly-snowy-rainy"
    _attr_options = EFFECTS
    _attr_should_poll = False

    def __init__(self, entry: ConfigEntry) -> None:
        """Initialize the select entity."""
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_effect"
        self._attr_current_option = "off"

    async def async_added_to_hass(self) -> None:
        """Restore last selected effect on startup."""
        await super().async_added_to_hass()
        last_state = await self.async_get_last_state()
        if last_state and last_state.state in EFFECTS:
            self._attr_current_option = last_state.state

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Expose filtering and display options to the frontend JS module."""
        opts = self._entry.options
        intensity = opts.get(CONF_INTENSITY, DEFAULT_INTENSITY)
        if intensity not in INTENSITY_OPTIONS:
            intensity = DEFAULT_INTENSITY

        allowed_users = opts.get(CONF_ALLOWED_USERS, DEFAULT_ALLOWED_USERS)
        if not isinstance(allowed_users, list):
            allowed_users = []

        return {
            CONF_ALLOWED_USERS: [str(u) for u in allowed_users if u],
            CONF_ALLOWED_DASHBOARDS: parse_dashboard_list(
                opts.get(CONF_ALLOWED_DASHBOARDS, DEFAULT_ALLOWED_DASHBOARDS)
            ),
            CONF_EXCLUDED_DASHBOARDS: parse_dashboard_list(
                opts.get(CONF_EXCLUDED_DASHBOARDS, DEFAULT_EXCLUDED_DASHBOARDS)
            ),
            CONF_INTENSITY: intensity,
            CONF_DISABLE_ON_MOBILE: bool(
                opts.get(CONF_DISABLE_ON_MOBILE, DEFAULT_DISABLE_ON_MOBILE)
            ),
            CONF_RESPECT_REDUCED_MOTION: bool(
                opts.get(
                    CONF_RESPECT_REDUCED_MOTION, DEFAULT_RESPECT_REDUCED_MOTION
                )
            ),
        }

    async def async_select_option(self, option: str) -> None:
        """Change the active weather overlay effect."""
        self._attr_current_option = option
        self.async_write_ha_state()
