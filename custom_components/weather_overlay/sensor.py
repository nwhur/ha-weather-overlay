"""Sensor platform for Weather Overlay."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .coordinator import WeatherOverlayCoordinator


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up Weather Overlay active effect sensor."""
    coordinator: WeatherOverlayCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([WeatherOverlayActiveEffectSensor(entry, coordinator)])


class WeatherOverlayActiveEffectSensor(SensorEntity):
    """Sensor exposing the resolved active effect and frontend filter attributes."""

    _attr_has_entity_name = False
    _attr_name = "Weather Overlay Active Effect"
    _attr_icon = "mdi:weather-partly-snowy-rainy"
    _attr_should_poll = False

    def __init__(
        self, entry: ConfigEntry, coordinator: WeatherOverlayCoordinator
    ) -> None:
        self._entry = entry
        self._coordinator = coordinator
        self._attr_unique_id = f"{entry.entry_id}_active_effect"

    @property
    def native_value(self) -> str:
        """Return currently rendered effect key."""
        return self._coordinator.active_effect

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Expose mode, visual tuning, and filter configuration."""
        return self._coordinator.get_sensor_attributes()

    async def async_added_to_hass(self) -> None:
        """Subscribe to coordinator updates."""
        await super().async_added_to_hass()
        self.async_on_remove(
            self._coordinator.add_listener(self.async_write_ha_state)
        )
