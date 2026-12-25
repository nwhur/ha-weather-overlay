"""Number platform for Weather Overlay live visual tuning."""

from __future__ import annotations

from homeassistant.components.number import NumberMode, RestoreNumber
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
    """Set up Weather Overlay visual tuning number entities."""
    coordinator: WeatherOverlayCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        [
            WeatherOverlayNumber(
                entry,
                coordinator,
                key="density",
                name="Weather Overlay Density",
                icon="mdi:dots-grid",
                min_value=0.3,
                max_value=2.0,
                step=0.1,
            ),
            WeatherOverlayNumber(
                entry,
                coordinator,
                key="speed",
                name="Weather Overlay Speed",
                icon="mdi:speedometer",
                min_value=0.4,
                max_value=2.0,
                step=0.1,
            ),
            WeatherOverlayNumber(
                entry,
                coordinator,
                key="opacity",
                name="Weather Overlay Opacity",
                icon="mdi:opacity",
                min_value=0.2,
                max_value=1.0,
                step=0.05,
            ),
        ]
    )


class WeatherOverlayNumber(RestoreNumber):
    """Number slider synced with the coordinator and frontend overlay."""

    _attr_has_entity_name = False
    _attr_mode = NumberMode.SLIDER
    _attr_should_poll = False

    def __init__(
        self,
        entry: ConfigEntry,
        coordinator: WeatherOverlayCoordinator,
        *,
        key: str,
        name: str,
        icon: str,
        min_value: float,
        max_value: float,
        step: float,
    ) -> None:
        self._entry = entry
        self._coordinator = coordinator
        self._key = key
        self._attr_unique_id = f"{entry.entry_id}_{key}"
        self._attr_name = name
        self._attr_icon = icon
        self._attr_native_min_value = min_value
        self._attr_native_max_value = max_value
        self._attr_native_step = step

    @property
    def native_value(self) -> float:
        """Return live value from coordinator."""
        return float(getattr(self._coordinator, self._key))

    async def async_added_to_hass(self) -> None:
        """Restore previously adjusted slider value if present."""
        await super().async_added_to_hass()
        last_data = await self.async_get_last_number_data()
        if last_data and last_data.native_value is not None:
            self._coordinator.set_visual(**{self._key: last_data.native_value})
        self.async_on_remove(
            self._coordinator.add_listener(self.async_write_ha_state)
        )

    async def async_set_native_value(self, value: float) -> None:
        """Update visual tuning parameter live."""
        self._coordinator.set_visual(**{self._key: value})
        self.async_write_ha_state()
