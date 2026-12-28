# Aqara Feeder Card

English | [Русский](README.ru.md)

Custom Lovelace card for Home Assistant to control an Aqara pet feeder (C1 / E1 and compatible Zigbee feeders) via [Zigbee2MQTT](https://www.zigbee2mqtt.io/) or [ZHA](https://www.home-assistant.io/integrations/zha/).

[![HACS](https://img.shields.io/badge/HACS-Custom-orange.svg?style=for-the-badge)](https://github.com/hacs/integration)
[![Release](https://img.shields.io/github/release/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/releases)
[![Stars](https://img.shields.io/github/stars/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/stargazers)
[![Issues](https://img.shields.io/github/issues/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/issues)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

## Features

- **Schedule tab** - view, add, edit, and delete feeding slots, then publish them to the feeder. Works with Zigbee2MQTT, or with ZHA when the custom C1 quirk exposes the four meal-slot entities, `Apply schedule`, and `Schedule status`.
- **Feed tab** - quick portion buttons (default `1`, `2`, `3`, `4`) and a 1-10 portion stepper with a confirmation dialog.
- **Settings tab** - feeder mode (`Schedule` / `Manual`), card language (`EN` / `RU`), vibration, button sound, portion weight, child lock, LED indicator, and firmware version.
- **Stats bar** - portions today, grams today, and grams per portion.
- **Theming and labels** - 7 configurable colors and overridable UI labels.
- **Visual editor** - auto-discovers Zigbee2MQTT and ZHA feeders from Home Assistant registries without YAML.

## Screenshots

<p align="center">
  <img src="screenshots/436shots_so.png" width="100%" alt="Aqara Feeder Card preview 1">
</p>
<p align="center">
  <img src="screenshots/147shots_so.png" width="100%" alt="Aqara Feeder Card preview 2">
</p>

## Requirements

| Requirement | Details |
| --- | --- |
| Home Assistant | 2023.1 or newer |
| Zigbee integration | Zigbee2MQTT (any recent version) or ZHA |
| MQTT integration | Configured in Home Assistant when using Zigbee2MQTT; not needed for ZHA |
| Feeder | Aqara Pet Feeder C1 / E1 or compatible Zigbee feeder |

## Installation

<details>
<summary><b>Via HACS</b></summary>

1. Open **HACS -> Frontend**.
2. Open the three-dot menu and select **Custom repositories**.
3. Add `https://github.com/badbadtrip/aqara-feeder-card` with category **Dashboard**.
4. Click **Download**.
5. Reload your browser.

</details>

<details>
<summary><b>Manual</b></summary>

1. Copy `aqara-feeder-card.js` to `/config/www/`.
2. Open **Settings -> Dashboards -> Resources**.
3. Add `/local/aqara-feeder-card.js` as **JavaScript module**.
4. Reload your browser.

</details>

## Adding and configuring the card

1. Open a Home Assistant dashboard in edit mode, click **Add card**, and select **Aqara Feeder**.
2. In **General settings**, select your device in **Feeder**. The editor detects Zigbee2MQTT and ZHA feeders and selects a single confident feeder automatically on a fresh card.
3. For Zigbee2MQTT, verify **MQTT command topic** (`zigbee2mqtt/<friendly_name>/set`) and save the card. If you use a custom base topic or device name, enter the topic manually. For ZHA, the editor fills the entities, sets `integration: zha`, leaves the topic empty, and selects the `Feed` button automatically.

On ZHA with the standard quirk, the Schedule tab shows a notice because no schedule entities exist. With the custom C1 quirk that adds four meal slots, `Apply schedule`, and `Schedule status`, the editor auto-maps those entities and the Schedule tab shows and edits up to four meals. Per-meal day selections are preserved when editing times and portions; new meals default to `Every day`. Feeding, mode, switches, stats, and error display work on both integrations. If your feeder is not listed, check that it appears in the MQTT or ZHA integration. If some entities did not match or registry access failed, open the **Entities** sections and select them manually. For a minimal manual Zigbee2MQTT setup, set `topic`, `entity_schedule`, and `entity_serving_size`.

When you switch to another feeder, the editor replaces `device_id`, `topic`, and auto-mapped entities in one update and clears unmatched auto-mapped fields. If your saved `topic` or entities differ from the newly selected feeder, the editor asks for confirmation before overwriting them.

Minimal YAML example:

```yaml
type: custom:aqara-feeder-card
title: Feed the cat
icon: 🐱
topic: zigbee2mqtt/Feeder/set
```

## Language

The card and visual editor default to English (`en`) regardless of the Home Assistant profile language.

You can switch between English and Russian in two places:
- **Visual editor**: **General settings -> Language** (`English (default)`, `Русский`, or `Auto (Home Assistant)`). Saved in card config.
- **Card Settings tab**: **Language** (`EN` / `RU`). Stored locally in browser `localStorage` (`aqara_feeder_card_lang`) and overrides the card config for that browser until `language` is changed in the editor.

## Configuration reference

<details>
<summary><b>General options</b></summary>

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `language` | string | `en` | UI language: `en`, `ru`, or `auto` (follows Home Assistant profile) |
| `device_id` | string | `""` | Home Assistant device ID selected in the visual editor |
| `integration` | string | `zigbee2mqtt` | Zigbee integration: `zigbee2mqtt` or `zha` (set automatically by device discovery) |
| `topic` | string | `zigbee2mqtt/Feeder/set` | MQTT command topic for Zigbee2MQTT; empty for ZHA |
| `zha_schedule` | object | `""` | ZHA meal-slot, status, and apply entity map (auto-filled by device discovery) |
| `title` | string | `Feeder` | Card title (localized when not set explicitly) |
| `icon` | string | `🐱` | Emoji or image path, e.g. `/local/images/cat.png` |
| `max_schedules` | number | `6` | Maximum number of schedule slots |
| `quick_feed_sizes` | number[] | `[1, 2, 3, 4]` | Portion counts shown on quick-feed buttons (1-10) |
| `quick_feed_default` | number | `0` | Portion count highlighted with a star (`0` disables) |
| `vibration_enabled` | boolean | `true` | Haptic feedback on mobile |
| `sound_enabled` | boolean | `false` | Short click sound on button press |
| `mqtt_retain` | boolean | `false` | Add `retain: true` to Zigbee2MQTT MQTT publish calls |

</details>

<details>
<summary><b>Labels (optional)</b></summary>

Default values follow the active `language` unless overridden.

| Key | Default (`en`) | Default (`ru`) |
| --- | --- | --- |
| `label_schedule` | `Schedule` | `Расписание` |
| `label_feed` | `Feed` | `Покормить` |
| `label_settings` | `Settings` | `Настройки` |
| `label_portions_today` | `Portions today` | `Порций сегодня` |
| `label_grams_today` | `Grams today` | `Граммов сегодня` |
| `label_per_portion` | `Portion weight` | `Вес порции` |
| `label_status_passed` | `Passed` | `Прошло` |
| `label_status_next` | `Next` | `Следующее` |
| `label_status_pending` | `Pending` | `Ожидается` |

</details>

<details>
<summary><b>Colors (optional - any valid CSS color)</b></summary>

| Key | Default | Used for |
| --- | --- | --- |
| `color_accent` | `rgb(255,218,120)` | Active tab, Save/Apply buttons |
| `color_positive` | `rgb(206,245,149)` | Online dot, Feed button |
| `color_danger` | `rgb(255,145,138)` | Error badge, delete button |
| `color_warning` | `rgb(255,181,129)` | Reserved accent color |
| `color_card_bg` | `#111318` | Card background |
| `color_block_bg` | `#1c1f27` | Stats tiles, list rows, popups |
| `color_block_bg2` | `#262a35` | Buttons, inputs, hover states |

</details>

<details>
<summary><b>Entities</b></summary>

Entity IDs are created by Zigbee2MQTT or ZHA when the feeder is paired. Find them at **Settings -> Devices & Services -> Zigbee2MQTT / ZHA -> your feeder**.

| Key | Default | Notes |
| --- | --- | --- |
| `entity_schedule` | `sensor.feeder_schedule` | Required for schedule tab |
| `entity_schedule_pretty` | `""` | Optional header text when schedule is unavailable |
| `entity_portions_day` | `""` | Auto-filled by editor if present |
| `entity_weight_day` | `""` | Auto-filled by editor if present |
| `entity_portion_weight` | `number.feeder_portion_weight` | Grams per portion |
| `entity_serving_size` | `number.feeder_serving_size` | Serving size for manual feed |
| `entity_feeding_source` | `sensor.feeder_feeding_source` | Last feeding source |
| `entity_feeding_size` | `sensor.feeder_feeding_size` | Last portion size |
| `entity_mode` | `select.feeder_mode` | `schedule` / `manual` |
| `entity_child_lock` | `switch.feeder_child_lock` | Child lock toggle |
| `entity_led` | `switch.feeder_led_indicator` | LED indicator toggle |
| `entity_error` | `binary_sensor.feeder_error` | Error badge in header |
| `entity_update` | `update.feeder` | Firmware version in Settings |
| `entity_feed` | `""` | ZHA `Feed` button (auto-filled by editor; ZHA feeds by pressing it) |
| `entity_food_level` | `""` | Optional 0-100% sensor for header progress bar |

</details>

## Full YAML example

<details>
<summary>Click to expand</summary>

```yaml
type: custom:aqara-feeder-card
language: en
title: Whiskers
icon: /local/images/cat.png
integration: zigbee2mqtt
topic: zigbee2mqtt/Feeder/set
max_schedules: 6
quick_feed_sizes: [1, 2, 3, 4]
quick_feed_default: 0
vibration_enabled: true
sound_enabled: false
mqtt_retain: false
color_accent: "rgb(255,218,120)"
color_positive: "rgb(206,245,149)"
color_danger: "rgb(255,145,138)"
color_warning: "rgb(255,181,129)"
color_card_bg: "#111318"
color_block_bg: "#1c1f27"
color_block_bg2: "#262a35"
label_schedule: Schedule
label_feed: Feed
label_settings: Settings
label_portions_today: Portions today
label_grams_today: Grams today
label_per_portion: Portion weight
label_status_passed: Passed
label_status_next: Next
label_status_pending: Pending
entity_schedule: sensor.feeder_schedule
entity_portions_day: sensor.feeder_portions_per_day
entity_weight_day: sensor.feeder_weight_per_day
entity_portion_weight: number.feeder_portion_weight
entity_serving_size: number.feeder_serving_size
entity_feeding_source: sensor.feeder_feeding_source
entity_feeding_size: sensor.feeder_feeding_size
entity_mode: select.feeder_mode
entity_child_lock: switch.feeder_child_lock
entity_led: switch.feeder_led_indicator
entity_error: binary_sensor.feeder_error
entity_update: update.feeder
entity_feed: ""
```

</details>

## Finding the MQTT topic (Zigbee2MQTT)

Open **Zigbee2MQTT -> Devices** and find your feeder. Its friendly name forms the command topic:

```text
zigbee2mqtt/<friendly_name>/set
```

For example, if the friendly name is `Feeder`:

```text
zigbee2mqtt/Feeder/set
```

## Troubleshooting

<details>
<summary><b>Card does not appear in the card picker</b></summary>

1. Verify that `/local/aqara-feeder-card.js` is listed under **Settings -> Dashboards -> Resources** as **JavaScript module**.
2. Hard-reload the browser (`Ctrl+Shift+R` / `Cmd+Shift+R`).
3. Clear the browser cache if the old bundle remains cached.

</details>

<details>
<summary><b>Stats bar shows 0 or unknown</b></summary>

Portions and grams today come from Zigbee2MQTT entities (`portions_per_day` and `weight_per_day`) or ZHA entities (`portions_dispensed_today` and `weight_dispensed_today`) without template sensors. If they show `-`:

- Verify the entity IDs in **Settings -> Devices & Services -> Zigbee2MQTT / ZHA -> your feeder**.
- After pairing or an integration restart, these sensors can stay `unknown` until the next feeding.

</details>

<details>
<summary><b>Schedule is not sent to the feeder</b></summary>

- Check that `topic` matches `zigbee2mqtt/<friendly_name>/set`.
- Open **Zigbee2MQTT -> Devices -> your feeder -> Exposes** and verify that `schedule` is exposed.
- Test publishing to the topic under **Developer Tools -> MQTT** to confirm broker connectivity.
- On ZHA, the quirk doesn't expose the schedule yet, so the tab shows a notice instead of the schedule list.

</details>

<details>
<summary><b>Feeder shows as offline</b></summary>

- Online status uses the Zigbee2MQTT availability state. Check that `availability: true` is enabled in Zigbee2MQTT `configuration.yaml`.
- If the feeder was recently paired, restart Zigbee2MQTT.

</details>

<details>
<summary><b>Feeder does not dispense on schedule</b></summary>

Check the feeder mode. In `manual` mode, the feeder skips scheduled feedings while keeping the schedule list intact. The card shows a **Schedule paused** banner on the Schedule tab; click **Enable schedule** or set `select.feeder_mode` to `schedule`.

</details>

## Contributing

Open an issue first to discuss changes before submitting a PR. If you change the card UI, include a screenshot in the PR description.

Source files live in `src/` and are bundled into `aqara-feeder-card.js` with [esbuild](https://esbuild.github.io/). Do not edit `aqara-feeder-card.js` manually; edit `src/`, rebuild, and commit both. CI fails if the bundle is out of date.

```bash
npm ci
node --test
npm run build
npm run check
git diff --check
```

| Path | Role |
| --- | --- |
| `src/index.js` | Entry point: registers `<aqara-feeder-card>` and `<aqara-feeder-card-editor>` |
| `src/i18n.js` | EN / RU dictionaries and language resolution |
| `src/defaults.js` | Default configuration |
| `src/card/card.js` | Card lifecycle, layout, tab switching |
| `src/card/state.js` | Schedule state, MQTT publishing, feeding |
| `src/card/header.js` | Header, online status, countdown, food bar, stats |
| `src/card/format.js` | State, countdown, and weight formatters |
| `src/card/tabs/*.js` | Schedule, Feed, and Settings tabs |
| `src/card/dialogs.js` | Feed confirmation and schedule slot popups |
| `src/card/feedback.js` | Vibration, click sound, snackbar |
| `src/card/styles.js` | Card CSS |
| `src/editor/*` | Visual config editor and device discovery |

## License

[MIT](LICENSE)
