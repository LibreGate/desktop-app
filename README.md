<p align="center">
  <img src="./src/assets/image/libregate-logo.png" alt="LibreGate" width="144">
</p>

<h1 align="center">
  🗽 LibreGate Connect
</h1>

<p align="center">
  Клиент LibreGate для Windows, macOS и Linux.
  <br>
  Ядро — <a href="https://github.com/Mrvibecodic/clod-core">Clod Core</a>, форк Mihomo с патчами;
  запасным встроенным ядром идёт стоковый <a href="https://github.com/MetaCubeX/mihomo">Mihomo</a>.
  <br>
  Форк <a href="https://github.com/clash-verge-rev/clash-verge-rev">Clash Verge Rev</a>.
</p>

<p align="center">
  Languages: <b>Русский</b> · <a href="./docs/README_en.md">English</a>
  ·
  <a href="https://github.com/LibreGate/releases/releases">Скачать</a>
  ·
  <a href="./PRIVACY_POLICY.ru.md">Конфиденциальность</a>
</p>

---

## Что это

Входите в аккаунт LibreGate (по email или через Telegram) или вставляете ссылку на подписку,
нажимаете одну кнопку — и компьютер подключён. Всё, что панель
сообщает о подписке (тариф, срок, трафик, логотип, объявления, ссылки на кабинет и поддержку),
приложение показывает на главном экране.

Техническая часть Clash Verge Rev — правила, соединения, логи, редакторы конфигов — никуда не
делась: она в расширенном режиме и в продвинутых настройках.

<p align="center">
  <img src="./docs/screenshots/home-simple.png" alt="Простой режим" width="260">
  <img src="./docs/screenshots/servers.png" alt="Выбор сервера" width="260">
  <img src="./docs/screenshots/home-dark.png" alt="Тёмная тема" width="260">
</p>

## Что умеет

* **Одна кнопка.** Простой режим по умолчанию: подключение, сервер, трафик и срок. Расширенный
  режим включается в Настройки → Основные.
* **Системный прокси или TUN.** TUN перехватывает трафик всех программ. На Windows фоновую службу
  для него ставит установщик, на Linux — пакет, на macOS — само приложение при первом включении.
* **Подписка грузится, даже если домен провайдера заблокирован.** Сначала как задано в свойствах
  подписки в клиенте (по умолчанию напрямую), потом через уже поднятый туннель, потом через
  системный прокси. Понимает запасной адрес подписки и перевод на него.
* **Понятные состояния.** «Подписка истекла», «Трафик закончился», «Лимит устройств исчерпан»,
  «Провайдер не выдал серверы» — словами, а не пустым списком серверов.
* **Срок по часам панели.** Неверное время на компьютере срок не сдвигает. Когда срок истёк,
  подписка сама обновляется, чтобы сразу показать продление или состояние «истекла» (при неудаче
  повторяет с паузами).
* **Выбор сервера не сбрасывается** тестом задержек, обновлением подписки и перезапуском.
  Избранные серверы — наверху списка.
* **Неудачное обновление не ломает рабочий профиль.** Конфиг, который не принял ядро, не
  применяется, прежний остаётся. Исключение — отказ панели по лимиту устройств: тогда прежние
  серверы убираются, иначе лимит бы не работал.
* **Лимит устройств.** Идентификатор устройства стабилен между обновлениями; сам машинный
  идентификатор и имя компьютера никуда не уходят. Отправку можно выключить.
* **Отчёт для поддержки** одной кнопкой — без адресов подписки, токенов и истории посещений.
* **Два ядра.** [Clod Core](https://github.com/Mrvibecodic/clod-core) (по умолчанию) и запасной
  Mihomo от MetaCubeX без изменений. Clod Core — наш форк стабильного Mihomo: новая
  библиотека TLS-отпечатков utls v1.9.0-mod-meta (Firefox 148, Safari 26.3); узел, у которого
  проверка зависла или оборвалась, проверяется второй раз и мёртвым считается, только если не
  ответил и тогда, а нестабильный узел проигрывает стабильному. Переключаются только вручную: Настройки →
  Продвинутые настройки → Настройки Clash → «Ядро Clash»; каждое ядро обновляется из своих
  релизов.
* **Обновляется само.** Переключатель «Предварительные сборки» в Настройки → Основные включает
  альфа- и бета-версии; без него приходят только стабильные. В самих предварительных сборках он
  по умолчанию включён.
* **Не решает за пользователя.** Свои настройки пользователя важнее подсказок панели; чужой
  системный прокси не трогается; пустая группа серверов отвергает трафик, а не пускает его мимо
  туннеля.

## Установка

Все сборки — на [странице загрузки](https://github.com/LibreGate/releases/releases).

| Система | Что скачать |
| --- | --- |
| Windows x64 | установщик `.exe` — ставит приложение, службу для TUN и правило брандмауэра для ядер. Есть портативный `.zip`: работает без установки, но сама не обновляется — новую версию берите со страницы загрузки |
| macOS 11+ (Apple Silicon и Intel) | `.dmg` |
| Linux x86_64 | `.deb` или `.rpm`. На системах с systemd пакет сразу регистрирует службу для TUN |

## Документация

* [docs/BUILDING.md](./docs/BUILDING.md) — сборка из исходников.
* [docs/RELEASING.md](./docs/RELEASING.md) — выпуск релиза.

## Сборка

Коротко: `pnpm install`, `pnpm prebuild`, `pnpm dev`. Подробно — в
[docs/BUILDING.md](./docs/BUILDING.md).

## Благодарности

LibreGate Connect основан на [Clod Clash](https://github.com/Mrvibecodic/clod-clash).

LibreGate Connect не существовал бы без этих проектов:

* [MetaCubeX/mihomo](https://github.com/MetaCubeX/mihomo) — ядро, на котором всё работает.
  По умолчанию стоит [Clod Core](https://github.com/Mrvibecodic/clod-core) — форк Mihomo
  с патчами; официальный бинарник без изменений встроен запасным ядром.
* [clash-verge-rev/clash-verge-rev](https://github.com/clash-verge-rev/clash-verge-rev) —
  приложение, форком которого является LibreGate Connect. Весь интерфейс, работа с профилями,
  системный прокси, TUN, служба, трей — их работа.
* [zzzgydi/clash-verge](https://github.com/zzzgydi/clash-verge) — оригинальный Clash Verge,
  с которого началась эта линия клиентов.
* [tauri-apps/tauri](https://github.com/tauri-apps/tauri) — фреймворк приложения.
* [Dreamacro/clash](https://github.com/Dreamacro/clash) — прародитель ядра.
* [remnawave/panel](https://github.com/remnawave/panel) — панель, под которую сделан форк;
  базовый набор заголовков подписки взят из её реализации.

Компоненты, которые едут вместе с приложением:

* [clash-verge-rev/clash-verge-service-ipc](https://github.com/clash-verge-rev/clash-verge-service-ipc)
  — системная служба, без которой не работает TUN, и протокол общения с ней.
* [clash-verge-rev/sysproxy-rs](https://github.com/clash-verge-rev/sysproxy-rs),
  [tauri-plugin-mihomo](https://github.com/clash-verge-rev/tauri-plugin-mihomo),
  [clash-verge-logger](https://github.com/clash-verge-rev/clash-verge-logger) — системный прокси,
  клиент к API ядра и логгер.
* [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) — базы `country.mmdb`,
  `geosite.dat`, `geoip.dat` в поставке.
* [Kuingsmile/uwp-tool](https://github.com/Kuingsmile/uwp-tool) — `enableLoopback.exe` для
  UWP-приложений на Windows; NSIS Simple Service Plugin — в установщике.
* Интерфейс построен на [React](https://react.dev), [MUI](https://mui.com),
  [Emotion](https://emotion.sh), [i18next](https://www.i18next.com),
  [Monaco Editor](https://microsoft.github.io/monaco-editor/), SWR, ahooks и dnd-kit.

Отдельно — проектам, у которых мы подсмотрели продуктовые решения и состав заголовков.
Чужого кода в них мы не брали, только форматы и подходы:
[FlClash](https://github.com/chen08209/FlClash) и его форк
[FlClashX](https://github.com/pluralplay/FlClashX) — синоним заголовка режима интерфейса и схема
«желаемое против фактического» для TUN; [koala-clash](https://github.com/coolcoala/koala-clash) —
формат User-Agent и подача версии системы вместо имени компьютера;
[Prizrak-Box](https://github.com/legiz-ru/Prizrak-Box) — синтаксис цветовой разметки `#RRGGBB`
в объявлениях, синоним `global-mode` и описание сервера из подписки;
[dropweb](https://github.com/enkinvsh/dropweb) — защиты кэша логотипа, редакция адресов в логах
и отчёт для поддержки.

Флаги стран в селекторе серверов — набор
[HatScripts/circle-flags](https://github.com/HatScripts/circle-flags) (MIT). Он поставляется
с приложением локально (`src/public/flags`, там же текст лицензии): эмодзи-флаги не рисуются
на Windows, а тянуть их из сети клиенту, работающему во враждебной сети, нельзя.

## Лицензия

GPL-3.0, как и у Clash Verge Rev. Текст — в файле [LICENSE](./LICENSE).

LibreGate Connect — изменённая версия [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)
`v2.5.2`. Изменения внесены в 2026 году; в исходниках они помечены маркером `clod:` — по нему видно,
что именно отличается от апстрима.

Флаги стран в `src/public/flags` — набор
[HatScripts/circle-flags](https://github.com/HatScripts/circle-flags), лицензия MIT, текст лежит
рядом с ними в [`src/public/flags/LICENSE`](./src/public/flags/LICENSE). Шрифт
`src/assets/fonts/Twemoji.Mozilla.ttf` — сборка Mozilla на основе
[Twemoji](https://github.com/jdecked/twemoji); графика Twemoji распространяется по
[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), авторство — Twitter, Inc. и участники
проекта.
