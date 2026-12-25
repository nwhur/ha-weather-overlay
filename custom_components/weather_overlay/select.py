"""Select platform for Weather Overlay."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from .const import DOMAIN, MODE_OPTIONS
from .coordinator import WeatherOverlayCoordinator


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up Weather Overlay mode select entity."""
    coordinator: WeatherOverlayCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([WeatherOverlayModeSelect(entry, coordinator)])


class WeatherOverlayModeSelect(SelectEntity, RestoreEntity):
    """Mode selector: 'auto' follows weather/dates, others override manually."""

    _attr_has_entity_name = False
    _attr_name = "Weather Overlay Mode"
    _attr_icon = "mdi:weather-snowy-rainy"
    _attr_options = MODE_OPTIONS
    _attr_should_poll = False

    def __init__(
        self, entry: ConfigEntry, coordinator: WeatherOverlayCoordinator
    ) -> None:
        self._entry = entry
        self._coordinator = coordinator
        self._attr_unique_id = f"{entry.entry_id}_mode"

    @property
    def current_option(self) -> str:
        """Return currently selected mode."""
        return self._coordinator.mode

    async def async_added_to_hass(self) -> None:
        """Restore previous mode on startup."""
        await super().async_added_to_hass()
        last_state = await self.async_get_last_state()
        if last_state and last_state.state in MODE_OPTIONS:
            self._coordinator.mode = last_state.state
        self._coordinator.recalculate()
        self.async_on_remove(
            self._coordinator.add_listener(self.async_write_ha_state)
        )

    async def async_select_option(self, option: str) -> None:
        """Update selected mode."""
        self._coordinator.set_mode(option)
        self.async_write_ha_state()
