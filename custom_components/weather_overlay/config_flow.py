"""Config flow for Weather Overlay."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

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
    DOMAIN,
    INTENSITY_OPTIONS,
)


async def _async_build_schema(
    hass: HomeAssistant, defaults: dict[str, Any]
) -> vol.Schema:
    """Build shared config/options schema with dynamic HA user choices."""
    users = await hass.auth.async_get_users()
    user_options = [
        SelectOptionDict(value=user.id, label=user.name or user.id)
        for user in users
        if not user.system_generated
    ]

    intensity_options = [
        SelectOptionDict(value=val, label=val) for val in INTENSITY_OPTIONS
    ]

    return vol.Schema(
        {
            vol.Optional(
                CONF_ALLOWED_USERS,
                default=defaults.get(CONF_ALLOWED_USERS, DEFAULT_ALLOWED_USERS),
            ): SelectSelector(
                SelectSelectorConfig(
                    options=user_options,
                    multiple=True,
                    mode=SelectSelectorMode.DROPDOWN,
                )
            ),
            vol.Optional(
                CONF_ALLOWED_DASHBOARDS,
                default=defaults.get(
                    CONF_ALLOWED_DASHBOARDS, DEFAULT_ALLOWED_DASHBOARDS
                ),
            ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
            vol.Optional(
                CONF_EXCLUDED_DASHBOARDS,
                default=defaults.get(
                    CONF_EXCLUDED_DASHBOARDS, DEFAULT_EXCLUDED_DASHBOARDS
                ),
            ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
            vol.Optional(
                CONF_INTENSITY,
                default=defaults.get(CONF_INTENSITY, DEFAULT_INTENSITY),
            ): SelectSelector(
                SelectSelectorConfig(
                    options=intensity_options,
                    mode=SelectSelectorMode.DROPDOWN,
                    translation_key="intensity",
                )
            ),
            vol.Optional(
                CONF_DISABLE_ON_MOBILE,
                default=defaults.get(
                    CONF_DISABLE_ON_MOBILE, DEFAULT_DISABLE_ON_MOBILE
                ),
            ): BooleanSelector(),
            vol.Optional(
                CONF_RESPECT_REDUCED_MOTION,
                default=defaults.get(
                    CONF_RESPECT_REDUCED_MOTION, DEFAULT_RESPECT_REDUCED_MOTION
                ),
            ): BooleanSelector(),
        }
    )


class WeatherOverlayConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Weather Overlay."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Handle the initial step."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        if user_input is not None:
            return self.async_create_entry(
                title="Weather Overlay",
                data={},
                options=user_input,
            )

        schema = await _async_build_schema(self.hass, {})
        return self.async_show_form(step_id="user", data_schema=schema)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options flow handler."""
        return WeatherOverlayOptionsFlow()


class WeatherOverlayOptionsFlow(OptionsFlow):
    """Handle options flow for Weather Overlay."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Manage Weather Overlay options."""
        if user_input is not None:
            return self.async_create_entry(data=user_input)

        schema = await _async_build_schema(
            self.hass, dict(self.config_entry.options)
        )
        return self.async_show_form(step_id="init", data_schema=schema)
