"""The Weather Overlay integration."""

from __future__ import annotations

from pathlib import Path

import voluptuous as vol

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv

from .const import (
    ATTR_DURATION_MINUTES,
    ATTR_EFFECT,
    DOMAIN,
    EFFECTS,
    SERVICE_CANCEL_PREVIEW,
    SERVICE_PREVIEW,
    STATIC_URL_PATH,
    VERSION,
)
from .coordinator import WeatherOverlayCoordinator

PLATFORMS: list[Platform] = [Platform.SELECT, Platform.SENSOR, Platform.NUMBER]
DATA_REGISTERED_STATIC = "static_registered"
DATA_SERVICES_REGISTERED = "services_registered"

PREVIEW_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_EFFECT): vol.In(EFFECTS),
        vol.Optional(ATTR_DURATION_MINUTES, default=5): vol.All(
            vol.Coerce(float), vol.Range(min=0.5, max=60.0)
        ),
    }
)


def _get_coordinators(hass: HomeAssistant) -> list[WeatherOverlayCoordinator]:
    data = hass.data.get(DOMAIN, {})
    return [v for v in data.values() if isinstance(v, WeatherOverlayCoordinator)]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Weather Overlay from a config entry."""
    domain_data = hass.data.setdefault(DOMAIN, {})

    if not domain_data.get(DATA_REGISTERED_STATIC):
        frontend_dir = Path(__file__).parent / "frontend"
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    STATIC_URL_PATH,
                    str(frontend_dir),
                    cache_headers=False,
                )
            ]
        )
        add_extra_js_url(hass, f"{STATIC_URL_PATH}/weather-overlay.js?v={VERSION}")
        add_extra_js_url(
            hass, f"{STATIC_URL_PATH}/weather-overlay-card.js?v={VERSION}"
        )
        domain_data[DATA_REGISTERED_STATIC] = True

    coordinator = WeatherOverlayCoordinator(hass, entry)
    domain_data[entry.entry_id] = coordinator
    await coordinator.async_start()

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    if not domain_data.get(DATA_SERVICES_REGISTERED):
        async def _handle_preview(call: ServiceCall) -> None:
            effect = call.data[ATTR_EFFECT]
            duration = call.data.get(ATTR_DURATION_MINUTES, 5.0)
            for coord in _get_coordinators(hass):
                await coord.async_start_preview(effect, duration)

        async def _handle_cancel_preview(_call: ServiceCall) -> None:
            for coord in _get_coordinators(hass):
                await coord.async_cancel_preview()

        hass.services.async_register(
            DOMAIN, SERVICE_PREVIEW, _handle_preview, schema=PREVIEW_SCHEMA
        )
        hass.services.async_register(
            DOMAIN, SERVICE_CANCEL_PREVIEW, _handle_cancel_preview, schema=vol.Schema({})
        )
        domain_data[DATA_SERVICES_REGISTERED] = True

    entry.async_on_unload(entry.add_update_listener(_async_update_listener))
    return True


async def _async_update_listener(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Reload entry when options change."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    domain_data = hass.data.get(DOMAIN, {})
    coordinator = domain_data.pop(entry.entry_id, None)
    if isinstance(coordinator, WeatherOverlayCoordinator):
        await coordinator.async_stop()

    if not _get_coordinators(hass) and domain_data.get(DATA_SERVICES_REGISTERED):
        hass.services.async_remove(DOMAIN, SERVICE_PREVIEW)
        hass.services.async_remove(DOMAIN, SERVICE_CANCEL_PREVIEW)
        domain_data[DATA_SERVICES_REGISTERED] = False

    return unload_ok
