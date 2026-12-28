# Aqara Feeder Card

[English](README.md) | Русский

Кастомная карточка Lovelace для Home Assistant для управления кормушкой Aqara (C1 / E1 и совместимые Zigbee-кормушки) через [Zigbee2MQTT](https://www.zigbee2mqtt.io/) или [ZHA](https://www.home-assistant.io/integrations/zha/).

[![HACS](https://img.shields.io/badge/HACS-Custom-orange.svg?style=for-the-badge)](https://github.com/hacs/integration)
[![Release](https://img.shields.io/github/release/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/releases)
[![Stars](https://img.shields.io/github/stars/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/stargazers)
[![Issues](https://img.shields.io/github/issues/badbadtrip/aqara-feeder-card.svg?style=for-the-badge)](https://github.com/badbadtrip/aqara-feeder-card/issues)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

## Возможности

- **Вкладка «Расписание»** - просмотр, добавление, редактирование и удаление слотов расписания с отправкой в кормушку. Работает с Zigbee2MQTT или с ZHA, если пользовательский quirk C1 предоставляет четыре слота кормлений, `Apply schedule` и `Schedule status`.
- **Вкладка «Покормить»** - кнопки быстрой выдачи (по умолчанию `1`, `2`, `3`, `4`) и ручной выбор от 1 до 10 порций с подтверждением.
- **Вкладка «Настройки»** - режим работы («По расписанию» / «Ручной»), язык карточки (`EN` / `RU`), вибрация, звук кнопок, вес порции, блокировка от детей, световой индикатор и версия прошивки.
- **Статистика** - порций сегодня, граммов сегодня и вес одной порции.
- **Темы и подписи** - 7 настраиваемых цветов и переопределение всех подписей интерфейса.
- **Визуальный редактор** - автопоиск кормушек Zigbee2MQTT и ZHA из реестров Home Assistant без правки YAML.

## Скриншоты

<p align="center">
  <img src="screenshots/436shots_so.png" width="100%" alt="Превью Aqara Feeder Card 1">
</p>
<p align="center">
  <img src="screenshots/147shots_so.png" width="100%" alt="Превью Aqara Feeder Card 2">
</p>

## Требования

| Компонент | Требование |
| --- | --- |
| Home Assistant | 2023.1 или новее |
| Интеграция Zigbee | Zigbee2MQTT (любая актуальная версия) или ZHA |
| Интеграция MQTT | Настроена в Home Assistant при использовании Zigbee2MQTT; для ZHA не нужна |
| Кормушка | Aqara Pet Feeder C1 / E1 или совместимая Zigbee-кормушка |

## Установка

<details>
<summary><b>Через HACS</b></summary>

1. Откройте **HACS -> Frontend**.
2. Нажмите меню с тремя точками и выберите **Пользовательские репозитории**.
3. Укажите URL `https://github.com/badbadtrip/aqara-feeder-card` и категорию **Панель управления (Dashboard)**.
4. Нажмите **Скачать**.
5. Перезагрузите страницу в браузере.

</details>

<details>
<summary><b>Вручную</b></summary>

1. Скопируйте `aqara-feeder-card.js` в `/config/www/`.
2. Откройте **Настройки -> Панели управления -> Ресурсы**.
3. Добавьте ресурс `/local/aqara-feeder-card.js` с типом **Модуль JavaScript**.
4. Перезагрузите страницу в браузере.

</details>

## Добавление и настройка карточки

1. Откройте панель Home Assistant в режиме редактирования, нажмите **Добавить карточку** и выберите **Aqara Feeder**.
2. В разделе **General settings** (или **Основные настройки** после переключения языка) выберите устройство в списке **Кормушка**. Редактор определяет устройства Zigbee2MQTT и ZHA и автоматически выбирает единственную подходящую кормушку на новой карточке.
3. Для Zigbee2MQTT проверьте **MQTT command topic** (`zigbee2mqtt/<friendly_name>/set`) и сохраните карточку. Если базовый topic или имя устройства изменены, укажите адрес вручную. Для ZHA редактор заполняет сущности, устанавливает `integration: zha`, оставляет topic пустым и автоматически выбирает кнопку `Feed`.

В ZHA со стандартным quirk вкладка расписания показывает уведомление, поскольку сущностей расписания нет. С пользовательским quirk C1, который добавляет четыре слота кормлений, `Apply schedule` и `Schedule status`, редактор автоматически сопоставляет эти сущности, а вкладка расписания показывает и редактирует до четырёх кормлений. Выбранные дни для каждого кормления сохраняются при изменении времени и порций; новые кормления получают `Every day`. Кормление, режим, переключатели, статистика и ошибки работают в обеих интеграциях. Если кормушки нет в списке, проверьте, появилась ли она в интеграции MQTT или ZHA. При неполном сопоставлении или ошибке чтения реестров откройте разделы **Entities** и выберите сущности вручную. Для минимальной ручной настройки Zigbee2MQTT достаточно указать `topic`, `entity_schedule` и `entity_serving_size`.

При выборе другой кормушки редактор заменяет `device_id`, `topic` и автозаполняемые сущности за одно действие и очищает поля без сопоставления. Если сохранённый вручную `topic` или сущности отличаются от данных выбранной кормушки, редактор запросит подтверждение перед заменой.

Минимальный пример YAML:

```yaml
type: custom:aqara-feeder-card
language: ru
title: Кормушка
icon: 🐱
topic: zigbee2mqtt/Feeder/set
```

## Язык интерфейса

По умолчанию карточка и визуальный редактор запускаются на английском (`en`) независимо от языка профиля Home Assistant.

Переключить язык между английским и русским можно в двух местах:
- **Визуальный редактор**: **Language** (`English (default)`, `Русский` или `Auto (Home Assistant)`). Значение сохраняется в конфиг карточки.
- **Вкладка «Настройки» самой карточки**: переключатель **Язык** (`EN` / `RU`). Выбор сохраняется в `localStorage` браузера (`aqara_feeder_card_lang`) и действует поверх конфига в текущем браузере до следующего изменения `language` в редакторе.

## Справочник параметров

<details>
<summary><b>Основные настройки</b></summary>

| Ключ | Тип | По умолчанию | Описание |
| --- | --- | --- | --- |
| `language` | string | `en` | Язык интерфейса: `en`, `ru` или `auto` (по языку профиля HA) |
| `device_id` | string | `""` | ID устройства Home Assistant из визуального редактора |
| `integration` | string | `zigbee2mqtt` | Интеграция Zigbee: `zigbee2mqtt` или `zha` (задаётся автоматически при выборе устройства) |
| `topic` | string | `zigbee2mqtt/Feeder/set` | MQTT topic для команд Zigbee2MQTT; пустой для ZHA |
| `zha_schedule` | object | `""` | Карта сущностей слотов, статуса и применения расписания ZHA (заполняется автоматически) |
| `title` | string | `Feeder` / `Кормушка` | Заголовок карточки (локализуется, если не задан явно) |
| `icon` | string | `🐱` | Эмодзи или путь к изображению, например `/local/images/cat.png` |
| `max_schedules` | number | `6` | Максимум слотов расписания |
| `quick_feed_sizes` | number[] | `[1, 2, 3, 4]` | Набор порций на кнопках быстрой выдачи (1-10) |
| `quick_feed_default` | number | `0` | Любимое число порций со звёздочкой (`0` отключает) |
| `vibration_enabled` | boolean | `true` | Вибрация при нажатии на мобильных устройствах |
| `sound_enabled` | boolean | `false` | Короткий щелчок при нажатии кнопки |
| `mqtt_retain` | boolean | `false` | Добавляет `retain: true` к MQTT-командам Zigbee2MQTT |

</details>

<details>
<summary><b>Подписи (необязательно)</b></summary>

Если подпись не задана вручную, используется перевод для активного языка.

| Ключ | По умолчанию (`en`) | По умолчанию (`ru`) |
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
<summary><b>Цвета (необязательно - любой корректный CSS-цвет)</b></summary>

| Ключ | По умолчанию | Назначение |
| --- | --- | --- |
| `color_accent` | `rgb(255,218,120)` | Активная вкладка, кнопки сохранения |
| `color_positive` | `rgb(206,245,149)` | Индикатор сети, кнопка выдачи корма |
| `color_danger` | `rgb(255,145,138)` | Бейдж ошибки, кнопка удаления |
| `color_warning` | `rgb(255,181,129)` | Запасной акцентный цвет |
| `color_card_bg` | `#111318` | Фон карточки |
| `color_block_bg` | `#1c1f27` | Плитки статистики, строки, диалоги |
| `color_block_bg2` | `#262a35` | Кнопки, поля ввода, наведение |

</details>

<details>
<summary><b>Сущности</b></summary>

Сущности создаются Zigbee2MQTT или ZHA при сопряжении кормушки. Найти их можно в **Настройки -> Устройства и службы -> Zigbee2MQTT / ZHA -> ваша кормушка**.

| Ключ | По умолчанию | Примечание |
| --- | --- | --- |
| `entity_schedule` | `sensor.feeder_schedule` | Обязательно для вкладки расписания |
| `entity_schedule_pretty` | `""` | Необязательный текст заголовка, пока расписание недоступно |
| `entity_portions_day` | `""` | Подбирается редактором, если сущность есть |
| `entity_weight_day` | `""` | Подбирается редактором, если сущность есть |
| `entity_portion_weight` | `number.feeder_portion_weight` | Вес одной порции в граммах |
| `entity_serving_size` | `number.feeder_serving_size` | Число порций для ручной выдачи |
| `entity_feeding_source` | `sensor.feeder_feeding_source` | Источник последнего кормления |
| `entity_feeding_size` | `sensor.feeder_feeding_size` | Размер последней порции |
| `entity_mode` | `select.feeder_mode` | Режим `schedule` / `manual` |
| `entity_child_lock` | `switch.feeder_child_lock` | Блокировка от детей |
| `entity_led` | `switch.feeder_led_indicator` | Световой индикатор |
| `entity_error` | `binary_sensor.feeder_error` | Бейдж ошибки в заголовке |
| `entity_update` | `update.feeder` | Версия прошивки в настройках |
| `entity_feed` | `""` | Кнопка `Feed` в ZHA (заполняется редактором; кормление в ZHA нажимает её) |
| `entity_food_level` | `""` | Необязательный датчик 0-100% для шкалы корма в заголовке |

</details>

## Полный пример YAML

<details>
<summary>Развернуть пример</summary>

```yaml
type: custom:aqara-feeder-card
language: ru
title: Рыжик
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
label_schedule: Расписание
label_feed: Покормить
label_settings: Настройки
label_portions_today: Порций сегодня
label_grams_today: Граммов сегодня
label_per_portion: Вес порции
label_status_passed: Прошло
label_status_next: Следующее
label_status_pending: Ожидается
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

## Как узнать MQTT topic (Zigbee2MQTT)

Откройте **Zigbee2MQTT -> Устройства** и найдите кормушку. Её friendly name подставляется в topic:

```text
zigbee2mqtt/<friendly_name>/set
```

Например, если friendly name - `Feeder`:

```text
zigbee2mqtt/Feeder/set
```

## Решение проблем

<details>
<summary><b>Карточка не появляется в списке</b></summary>

1. Убедитесь, что `/local/aqara-feeder-card.js` добавлен в **Настройки -> Панели управления -> Ресурсы** как **Модуль JavaScript**.
2. Выполните жёсткую перезагрузку страницы (`Ctrl+Shift+R` / `Cmd+Shift+R`).
3. Очистите кеш браузера, если загружается старая версия.

</details>

<details>
<summary><b>В статистике отображается 0 или unknown</b></summary>

Количество порций и граммы за день приходят из сущностей Zigbee2MQTT (`portions_per_day` и `weight_per_day`) или ZHA (`portions_dispensed_today` и `weight_dispensed_today`), дополнительные шаблон-сенсоры не нужны. Если отображается `-`:

- Проверьте идентификаторы сущностей в **Настройки -> Устройства и службы -> Zigbee2MQTT / ZHA -> ваша кормушка**.
- Сразу после сопряжения или перезапуска интеграции датчики могут оставаться `unknown` до следующего кормления.

</details>

<details>
<summary><b>Расписание не отправляется в кормушку</b></summary>

- Проверьте, что `topic` совпадает с `zigbee2mqtt/<friendly_name>/set`.
- Откройте **Zigbee2MQTT -> Устройства -> ваша кормушка -> Exposes** и убедитесь, что поле `schedule` доступно.
- Проверьте публикацию тестового сообщения через **Инструменты разработчика -> MQTT**.
- В ZHA компонент пока не предоставляет расписание, поэтому на вкладке показывается уведомление вместо списка.

</details>

<details>
<summary><b>Кормушка отображается не в сети</b></summary>

- Статус берётся из механизма доступности Zigbee2MQTT. Убедитесь, что в `configuration.yaml` Zigbee2MQTT включено `availability: true`.
- Если устройство добавлено недавно, перезапустите Zigbee2MQTT.

</details>

<details>
<summary><b>Кормушка не кормит по расписанию</b></summary>

Проверьте режим кормушки. В режиме `manual` кормушка пропускает кормления по расписанию, сохраняя сам список. На вкладке расписания при этом показывается баннер **Расписание на паузе** - нажмите **Включить расписание** или переведите `select.feeder_mode` в `schedule`.

</details>

## Разработка и вклад в проект

Перед отправкой PR откройте issue для обсуждения изменений. При изменении интерфейса приложите скриншот к описанию PR.

Исходники находятся в `src/` и собираются в `aqara-feeder-card.js` с помощью [esbuild](https://esbuild.github.io/). Не редактируйте `aqara-feeder-card.js` вручную: меняйте `src/`, пересобирайте бандл и коммитьте оба изменения. CI проверяет актуальность бандла.

```bash
npm ci
node --test
npm run build
npm run check
git diff --check
```

| Путь | Назначение |
| --- | --- |
| `src/index.js` | Точка входа: регистрация `<aqara-feeder-card>` и `<aqara-feeder-card-editor>` |
| `src/i18n.js` | Словари EN / RU и выбор языка |
| `src/defaults.js` | Конфигурация по умолчанию |
| `src/card/card.js` | Жизненный цикл, разметка, переключение вкладок |
| `src/card/state.js` | Состояние расписания, отправка MQTT, кормление |
| `src/card/header.js` | Заголовок, статус сети, таймер, шкала корма, статистика |
| `src/card/format.js` | Форматирование статусов, времени и веса |
| `src/card/tabs/*.js` | Вкладки «Расписание», «Покормить» и «Настройки» |
| `src/card/dialogs.js` | Диалоги подтверждения кормления и редактирования слота |
| `src/card/feedback.js` | Вибрация, звук клика, snackbar |
| `src/card/styles.js` | Стили карточки |
| `src/editor/*` | Визуальный редактор и автопоиск устройств |

## Лицензия

[MIT](LICENSE)
