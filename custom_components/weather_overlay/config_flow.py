"""Config flow and 4-menu Options flow for Weather Overlay."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    EntitySelector,
    EntitySelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
    TimeSelector,
)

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
    DOMAIN,
)


def _default_options(weather_entity: str | None = None) -> dict[str, Any]:
    opts: dict[str, Any] = {
        CONF_WIND_THRESHOLD: DEFAULT_WIND_THRESHOLD,
        CONF_ENABLE_SUNNY: DEFAULT_ENABLE_SUNNY,
        CONF_ENABLE_CLEAR_NIGHT: DEFAULT_ENABLE_CLEAR_NIGHT,
        CONF_SNOW_DATES: DEFAULT_SNOW_DATES,
        CONF_CHERRY_BLOSSOM_DATES: DEFAULT_CHERRY_BLOSSOM_DATES,
        CONF_ALLOWED_USERS: list(DEFAULT_ALLOWED_USERS),
        CONF_ALLOWED_DASHBOARDS: DEFAULT_ALLOWED_DASHBOARDS,
        CONF_EXCLUDED_DASHBOARDS: DEFAULT_EXCLUDED_DASHBOARDS,
        CONF_DISABLE_ON_MOBILE: DEFAULT_DISABLE_ON_MOBILE,
        CONF_RESPECT_REDUCED_MOTION: DEFAULT_RESPECT_REDUCED_MOTION,
        CONF_QUIET_HOURS_ENABLED: DEFAULT_QUIET_HOURS_ENABLED,
        CONF_QUIET_START: DEFAULT_QUIET_START,
        CONF_QUIET_END: DEFAULT_QUIET_END,
        CONF_DEFAULT_DENSITY: DEFAULT_DENSITY,
        CONF_DEFAULT_SPEED: DEFAULT_SPEED,
        CONF_DEFAULT_OPACITY: DEFAULT_OPACITY,
    }
    if weather_entity:
        opts[CONF_WEATHER_ENTITY] = weather_entity
    return opts


class WeatherOverlayConfigFlow(ConfigFlow, domain=DOMAIN):
    """Zero-Config setup flow for Weather Overlay."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Auto-detect first weather entity and finish immediately when available."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        weather_ids = sorted(self.hass.states.async_entity_ids("weather"))
        if user_input is None and weather_ids:
            return self.async_create_entry(
                title="Weather Overlay",
                data={},
                options=_default_options(weather_ids[0]),
            )

        if user_input is not None:
            chosen = user_input.get(CONF_WEATHER_ENTITY) or None
            return self.async_create_entry(
                title="Weather Overlay",
                data={},
                options=_default_options(chosen),
            )

        schema = vol.Schema(
            {
                vol.Optional(CONF_WEATHER_ENTITY): EntitySelector(
                    EntitySelectorConfig(domain="weather")
                ),
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the 4-menu options flow handler."""
        return WeatherOverlayOptionsFlow()


class WeatherOverlayOptionsFlow(OptionsFlow):
    """4-menu Options flow for Weather Overlay."""

    def _merge_and_save(self, updates: dict[str, Any]) -> ConfigFlowResult:
        merged = dict(self.config_entry.options)
        for key, val in updates.items():
            if val is None or val == "":
                merged.pop(key, None)
            else:
                merged[key] = val
        # Preserve explicit empty strings for text fields that override defaults
        for text_key in (
            CONF_SNOW_DATES,
            CONF_CHERRY_BLOSSOM_DATES,
            CONF_ALLOWED_DASHBOARDS,
            CONF_EXCLUDED_DASHBOARDS,
        ):
            if text_key in updates and updates[text_key] == "":
                merged[text_key] = ""
        return self.async_create_entry(data=merged)

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Present 4-category configuration menu."""
        return self.async_show_menu(
            step_id="init",
            menu_options=[
                "weather_wind",
                "dates_calendar",
                "scope_quiet",
                "visuals",
            ],
        )

    async def async_step_weather_wind(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Configure weather entities, wind threshold, and sunny/clear night."""
        if user_input is not None:
            return self._merge_and_save(user_input)

        opts = self.config_entry.options
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_WEATHER_ENTITY,
                    description={"suggested_value": opts.get(CONF_WEATHER_ENTITY)},
                ): EntitySelector(EntitySelectorConfig(domain="weather")),
                vol.Optional(
                    CONF_FALLBACK_WEATHER_ENTITY,
                    description={
                        "suggested_value": opts.get(CONF_FALLBACK_WEATHER_ENTITY)
                    },
                ): EntitySelector(EntitySelectorConfig(domain="weather")),
                vol.Optional(
                    CONF_WIND_SENSOR,
                    description={"suggested_value": opts.get(CONF_WIND_SENSOR)},
                ): EntitySelector(EntitySelectorConfig(domain="sensor")),
                vol.Optional(
                    CONF_WIND_THRESHOLD,
                    default=opts.get(CONF_WIND_THRESHOLD, DEFAULT_WIND_THRESHOLD),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=1,
                        max=200,
                        step=1,
                        mode=NumberSelectorMode.BOX,
                        unit_of_measurement="km/h",
                    )
                ),
                vol.Optional(
                    CONF_ENABLE_SUNNY,
                    default=opts.get(CONF_ENABLE_SUNNY, DEFAULT_ENABLE_SUNNY),
                ): BooleanSelector(),
                vol.Optional(
                    CONF_ENABLE_CLEAR_NIGHT,
                    default=opts.get(
                        CONF_ENABLE_CLEAR_NIGHT, DEFAULT_ENABLE_CLEAR_NIGHT
                    ),
                ): BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="weather_wind", data_schema=schema)

    async def async_step_dates_calendar(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Configure seasonal/holiday dates and optional calendar entity."""
        if user_input is not None:
            return self._merge_and_save(user_input)

        opts = self.config_entry.options
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_SNOW_DATES,
                    default=opts.get(CONF_SNOW_DATES, DEFAULT_SNOW_DATES),
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
                vol.Optional(
                    CONF_CHERRY_BLOSSOM_DATES,
                    default=opts.get(
                        CONF_CHERRY_BLOSSOM_DATES, DEFAULT_CHERRY_BLOSSOM_DATES
                    ),
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
                vol.Optional(
                    CONF_CALENDAR_ENTITY,
                    description={"suggested_value": opts.get(CONF_CALENDAR_ENTITY)},
                ): EntitySelector(EntitySelectorConfig(domain="calendar")),
            }
        )
        return self.async_show_form(step_id="dates_calendar", data_schema=schema)

    async def async_step_scope_quiet(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Configure allowed users, dashboards, mobile toggle, and quiet hours."""
        if user_input is not None:
            return self._merge_and_save(user_input)

        opts = self.config_entry.options
        users = await self.hass.auth.async_get_users()
        user_options = [
            SelectOptionDict(value=u.id, label=u.name or u.id)
            for u in users
            if not u.system_generated
        ]

        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_ALLOWED_USERS,
                    default=opts.get(CONF_ALLOWED_USERS, DEFAULT_ALLOWED_USERS),
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=user_options,
                        multiple=True,
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Optional(
                    CONF_ALLOWED_DASHBOARDS,
                    default=opts.get(
                        CONF_ALLOWED_DASHBOARDS, DEFAULT_ALLOWED_DASHBOARDS
                    ),
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
                vol.Optional(
                    CONF_EXCLUDED_DASHBOARDS,
                    default=opts.get(
                        CONF_EXCLUDED_DASHBOARDS, DEFAULT_EXCLUDED_DASHBOARDS
                    ),
                ): TextSelector(TextSelectorConfig(type=TextSelectorType.TEXT)),
                vol.Optional(
                    CONF_DISABLE_ON_MOBILE,
                    default=opts.get(
                        CONF_DISABLE_ON_MOBILE, DEFAULT_DISABLE_ON_MOBILE
                    ),
                ): BooleanSelector(),
                vol.Optional(
                    CONF_RESPECT_REDUCED_MOTION,
                    default=opts.get(
                        CONF_RESPECT_REDUCED_MOTION, DEFAULT_RESPECT_REDUCED_MOTION
                    ),
                ): BooleanSelector(),
                vol.Optional(
                    CONF_QUIET_HOURS_ENABLED,
                    default=opts.get(
                        CONF_QUIET_HOURS_ENABLED, DEFAULT_QUIET_HOURS_ENABLED
                    ),
                ): BooleanSelector(),
                vol.Optional(
                    CONF_QUIET_START,
                    default=opts.get(CONF_QUIET_START, DEFAULT_QUIET_START),
                ): TimeSelector(),
                vol.Optional(
                    CONF_QUIET_END,
                    default=opts.get(CONF_QUIET_END, DEFAULT_QUIET_END),
                ): TimeSelector(),
            }
        )
        return self.async_show_form(step_id="scope_quiet", data_schema=schema)

    async def async_step_visuals(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Configure default visual density, speed, and opacity."""
        if user_input is not None:
            return self._merge_and_save(user_input)

        opts = self.config_entry.options
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_DEFAULT_DENSITY,
                    default=opts.get(CONF_DEFAULT_DENSITY, DEFAULT_DENSITY),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0.3,
                        max=2.0,
                        step=0.1,
                        mode=NumberSelectorMode.SLIDER,
                    )
                ),
                vol.Optional(
                    CONF_DEFAULT_SPEED,
                    default=opts.get(CONF_DEFAULT_SPEED, DEFAULT_SPEED),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0.4,
                        max=2.0,
                        step=0.1,
                        mode=NumberSelectorMode.SLIDER,
                    )
                ),
                vol.Optional(
                    CONF_DEFAULT_OPACITY,
                    default=opts.get(CONF_DEFAULT_OPACITY, DEFAULT_OPACITY),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=0.2,
                        max=1.0,
                        step=0.05,
                        mode=NumberSelectorMode.SLIDER,
                    )
                ),
            }
        )
        return self.async_show_form(step_id="visuals", data_schema=schema)
