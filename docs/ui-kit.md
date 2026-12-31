# Sambl UI

`@sambl/ui` — библиотека compound-компонентов на Ark UI. Она предоставляет структуру, поведение и общие style props, а внешний вид получает из `SamblProvider config`. Конфигурации компилируются отдельно для каждого mode выбранной platform collection. В пакет компонентов не встроены starter CSS или значения всех платформ. Все компоненты и функции импортируются из `@sambl/ui`. [Подключение конфигурации](ui-config-integration.md), [контракт](../packages/token-contract/README.md), [структура компонентов](token-components-structure.md).

Для разработки по имени компонента сначала используйте [компактный UI code CLI](ui-code-cli.md). Он читает тот же полный контракт и сгенерированный public API manifest, проверяет размеры и dimensions и выдаёт минимальный импорт с готовой JSX-композицией. Storybook остаётся средой интерактивной проверки, а не источником props.

```sh
pnpm --filter @sambl/ui generate:ui-code-api
pnpm --filter @sambl/token-contract build
pnpm ui:gen code button --size 400 --set variant=primary --set intent=brand
```

## Статическая платформа и SSR

Для приложения с фиксированной платформой экспортируйте архив с `stylesheet: 'external'` и скопируйте всю папку `platforms/web` в `src/sambl/web`. Подключите `sambl.css` один раз в head или через сборщик. Полный набор рецептов импортируется как `import { system } from './sambl/web/system'`. Передайте его в `<SamblProvider system={system}>` на сервере и клиенте. Собственный reset приложения можно сохранить через `resetCss={false}`.

При именованных импортах из `@sambl/ui` и TypeScript 7 можно собрать только нужные рецепты. Команды читают файлы выбранного tsconfig, учитывают вложенные части и зависимости. Первая обновляет `selected-system.ts`, вторая проверяет его без записи.

```sh
pnpm sambl-ui-recipes --project tsconfig.json --platform src/sambl/web
pnpm sambl-ui-recipes --project tsconfig.json --platform src/sambl/web --check
```

Используйте `import { system } from './sambl/web/selected-system'` и повторяйте генерацию после изменения импортов или экспорта. Исключите сгенерированный файл из автоформатирования. Для компонентов, которые становятся известны только во время работы приложения, используйте полный набор. Для смены платформы или загрузки проекта на лету оставьте обычный архив с `config.ts` и `<SamblProvider config={config}>`. Второй раз подключать CSS в этом режиме не нужно.

## Запуск каталога

После `pnpm install` из корня репозитория:

```sh
pnpm exec turbo run build --filter=@sambl/ui-storybook...
pnpm --filter @sambl/ui-storybook dev
```

Storybook доступен по `http://127.0.0.1:6006`. Статическая сборка: `pnpm --filter @sambl/ui-storybook build`. Проверки: `pnpm --filter @sambl/ui-storybook typecheck` и `pnpm --filter @sambl/ui-storybook test:e2e`.

Откройте [Sambl UI Docs](../apps/ui-docs/README.md) командой `pnpm ui:docs` по адресу `http://127.0.0.1:6029`. В Get Started описаны установка, SamblProvider, создание проекта и Core. В категориях есть превью компонентов. Для прямой ссылки на API используйте, например, `/actions/button#api`. Поиск открывается по ⌘K или Ctrl+K. Для работы с собственным контрактом используйте CLI или MCP.

Platform в toolbar загружает выбранный модуль через `@sambl/ui-config/platforms` и заменяет config внешнего провайдера. Каталог содержит имена modes и функции динамического импорта; сами CSS остальных платформ не загружаются. Одновременно применяется одна платформа. Theme переключает `data-theme` внутри её конфигурации. Media queries берутся из `modeCollections.<collection>.media.breakpoints` для выбранной платформы. Имя `size-class` не имеет специального значения.

## Контракт → конфигурация → CSS

В проекте на Vite с установленным `@sambl/ui-config` добавьте `samblUi()` в список плагинов в `vite.config.ts`. Сохраните остальные плагины проекта.

```ts
import { defineConfig } from 'vite';
import { samblUi } from '@sambl/ui-config/vite';

export default defineConfig({ plugins: [samblUi()] });
```

Плагин находит исходники проекта, выбирает используемые сочетания вариантов и подключает CSS. Если файлов проекта нет, он использует стартовый дизайн `web`. При запуске dev-сервера и перед сборкой плагин генерирует полные типы платформы. Оберните приложение в `SamblProvider`.

```tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';

export function App() {
  return (
    <SamblProvider config={config}>
      <Button.Root>Продолжить</Button.Root>
    </SamblProvider>
  );
}
```

Чтобы использовать свой контракт, положите `sambl.contract.json` и, если нужны настройки компилятора, `sambl.config.json` в корень приложения. В dev плагин следит за изменениями этих файлов и обновляет типы в `src/sambl.d.ts` для проектов с `src`. Если TypeScript запускается до Vite, выполните `pnpm sambl-ui-config typegen` перед проверкой. При SSR подключите CSS из клиентского manifest или используйте `stylesheet: 'inline'`.

Подробности выбора компонентов и вычисляемых значений приведены в [руководстве](ui-config-integration.md). Для динамического каталога без плагина `@sambl/ui-config/web`, `@sambl/ui-config/apple` и `@sambl/ui-config/android` содержат независимые конфигурации. Новые modes выбранной platform collection создают соответствующие модули. `platforms`, `platformImports` и `loadPlatformConfig(mode)` из `@sambl/ui-config/platforms` позволяют перечислять и загружать их без предварительной загрузки всех платформ. Смена `data-platform` сама по себе не переключает CSS: замените prop `config` на внешнем `SamblProvider`.

Провайдер подключает reset по умолчанию. Передайте `resetCss={false}`, если reset уже есть в приложении. При клиентском и серверном рендере провайдер вставляет CSS из непустого `config.css`. Для CSP доступен `nonce`. Вложенные провайдеры наследуют конфигурацию и не дублируют её stylesheet. Без внешнего config компоненты сохраняют структуру, поведение и явные style props, но остаются без визуальных рецептов дизайна.

Кнопка **Save & Export UI Config** сохраняет проект и выпускает ZIP с отдельным каталогом `platforms/<mode>/` для каждой платформы. В `platforms.json` находятся исходные имена modes и соответствующие пути. Скопируйте нужную папку в приложение, например в `src/sambl/`, и подключите её:

```tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from './sambl/config';

export function App() {
  return <SamblProvider config={config}><Button.Root>Продолжить</Button.Root></SamblProvider>;
}
```

ZIP содержит готовые CSS, рецепты, style system и типы. Импорт `config` автоматически подключает типы рецептов и стилей. Panda, PostCSS, ручные CSS-импорты и compiler package в приложении не требуются. Держите сгенерированные TypeScript-файлы внутри `tsconfig.include`. Обновляйте папку выбранной платформы целиком из нового экспорта. Только нужная конфигурация становится зависимостью приложения. Подробности SSR, динамического переключения и пользовательских имён modes — в [инструкции подключения](ui-config-integration.md).

Для локального контракта доступен CLI:

```sh
node packages/ui-config/dist/cli.js \
  --contract ./token-contract.json \
  --config ./ui-config.json \
  --zip ./generated-ui.zip
```

`--platform web` ограничивает экспорт одним mode. Без этого параметра ZIP содержит все платформы в независимых папках. `--config` принимает путь к JSON или JSON-строку. Дополнительный `--out` сохраняет промежуточные артефакты компилятора для разработки; готовому приложению они не нужны. CLI пока требует локальный `--contract`, загрузка по API и токену не реализована.

Файл `ui-config.json` задаёт соответствие слоёв слотам (`slots`), базовые свойства (`base`), дополнительные варианты (`variants`), значения по умолчанию (`defaultVariants`), селекторы состояний (`stateSelectors`) и режимов (`modeSelectors`):

```json
{
  "components": {
    "button": {
      "slots": { "label": "content" },
      "base": { "root": { "display": "inline-flex" } },
      "variants": { "emphasis": { "quiet": { "root": { "opacity": 0.8 } } } },
      "defaultVariants": { "emphasis": "quiet" }
    }
  },
  "modeSelectors": { "theme": { "dark": ":where([data-theme=\"dark\"]) &" } }
}
```

Конфигурация может определять компонент без собственного раздела токенов, например `board`, `shape`, `image` или аддоны. Его слоты и варианты входят в runtime config и typegen. Значения ссылаются на существующие core/semantic/shared-переменные. Дополнения объединяются по компоненту, слоту, оси и значению варианта, сохраняя соседние стили и селекторы.

При изменении контракта повторите экспорт: CSS и типы выпускаются одним запуском. Типы `size`, dimensions и дополнительных вариантов берутся из контракта/config, а не из демонстрационных Figma props. Theme и остальные mode collections работают внутри выбранной платформы; селекторы можно настроить через `modeSelectors`. CSS aliases остаются ссылками `var(...)`, чтобы изменение темы не требовало пересборки компонентов. Замеры браузера и пакетов приведены в [отчёте о размере и стилях](ui-bundle-size.md).

При изменении структуры в Figma сверьте публичный API, рецепт и примеры в Storybook. Служебные слои могут задавать стили без отдельной части компонента.

Шрифты приложение подключает отдельно. Starter использует CSS-семейство `Geist`; в Storybook его загружают `@fontsource-variable/geist` и локальные `@font-face` из `apps/ui-storybook/src/fonts.css`.

## Общие style props и media

Любая часть, которая выводит элемент, принимает CSS-свойства в camelCase. `Box`, `Flex`, `VStack` и `HStack` задают удобные базовые элементы; `as` меняет HTML-тег, а `asChild` переносит их свойства и стили на единственный дочерний элемент. Например:

```tsx
import { Box, Button, Flex, Typography } from '@sambl/ui';

<Box as="section" display="grid" gap="300" padding={{ base: '20px', md: '300' }}>
  <Typography preset="compact.300.accent">Настройки</Typography>
  <Flex asChild gap="100">
    <a href="/settings">Открыть настройки</a>
  </Flex>
  <Button.Root size={{ base: '400', md: '600' }} md={{ marginBlockStart: '300' }}>
    <Button.Label paddingInline="20px">Сохранить</Button.Label>
  </Button.Root>
</Box>
```

`marginBlockStart="300"` ссылается на `core.space.300` (12px в starter), `marginBlockStart="20px"` передаёт CSS напрямую. `width`/`height` читают `core.size`, отступы и gap — `core.space`, радиусы — `core.radius`, толщины — `core.stroke`; типографические свойства — соответствующие разделы `core.typography`. Для `color`, `background` и других цветовых свойств подсказки ограничены токенами `colors.*` (semantic) и `palette.*` (core): например, `colors.content.brand-primary` и `palette.brand.500`. Произвольные CSS-значения вроде `#123456` остаются допустимыми. Подсказки генерируются из контракта и отфильтровывают имена, не относящиеся к цвету. Свойства и refs исходного элемента сохраняются; стилевые атрибуты не попадают в DOM.

Объект значения принимает `base` и media-условия: `sm` означает min-width режима sm, `maxSm` — его max-width. Можно группировать несколько свойств под одним условием, например `md={{ padding: '300', color: 'colors.content.brand-primary' }}`. Оси рецептов тоже принимают адаптивные значения: `Button.Root size={{ base: '400', md: '600' }}`. Активна ровно одна media-коллекция. Границы для платформы уже выбраны в переданном `config`; остальные платформы в его media queries не входят. Порядок ключей в JSX не влияет на каскад: min-width идёт от меньшего к большему, max-width — от большего к меньшему. `base` применяется всегда. Стилевые props переопределяют рецепты, а нативный `style` сохраняет наивысший приоритет. Настройки конкретного проекта и типы media находятся в `style-system.ts` и `style-types.ts` выбранной папки платформы.

В редакторе выбор противоположной роли у занятой коллекции меняет media и platform местами за одно обновление. Сохранённые границы остаются у своих коллекций и восстанавливаются при обратном переключении. Пиксельные границы хранятся в контракте числами, например `minWidth: 360`; старые значения `"360px"` нормализуются при загрузке, сохранении и экспорте. Суффикс добавляется только при формировании CSS. Явные `rem` и `em` сохраняют свои единицы.

В TypeScript 7.1.2 при незавершённом ключе `margin={{ m` редакторский LSP предлагает глобальные имена, но пока не `md`. На пустом объекте `margin={{ }}` и при дополнении уже оформленного ключа `md` подсказки media-условий доступны. Типизация и проверка готового выражения работают.

Служебный MainLayout удалён из публичного API и Storybook. Для страницы используйте Box/Flex/VStack/HStack и media-условия. Status Bar и Platform Bottom Controls остаются только в исходном макете Figma.

`createSamblElement` принимает существующий компонент и собственные стили. Можно наследовать Board, Tappable и уже созданные таким способом элементы:

```tsx
import { Board, createSamblElement, Tappable } from '@sambl/ui';

const Card = createSamblElement(Board.Root, {
  padding: '16px',
  borderRadius: '12px',
});
const SpaciousCard = createSamblElement(Card, {
  padding: { base: '24px', md: '32px' },
});
const Action = createSamblElement(Tappable, { padding: '12px' });

<SpaciousCard as="section" padding={{ md: '40px' }}>Содержимое</SpaciousCard>;
<Action disabled onClick={handleAction}>Продолжить</Action>;
```

Приоритет: исходный рецепт → стили базового элемента → стили наследника → props в JSX → нативный `style`. Частичный объект media дополняет предыдущие режимы; скаляр заменяет значение целиком. Сохраняются props и поведение базового компонента, refs, `as` и `asChild`. Цепочка элементов, созданных фабрикой, объединяет стили за один проход вместо создания отдельного набора переопределений на каждом уровне. Интерактивный пример — **Foundations / Element Inheritance** в Storybook.

## Публичные компоненты

Компоненты с одним публичным элементом вызываются напрямую, например `<SemanticText>`, `<Separator />`, `<Tappable>` и `<NotificationProvider>`. У составных компонентов есть именованные части, например `Button.Root` и `Button.Label`. Корневой элемент принимает DOM/Ark props и сгенерированные варианты рецепта. Контролируемое состояние остаётся в приложении: `checked`/`onCheckedChange` у Checkbox и Switch, `value`/`onValueChange` у Radio, Select и Slider. Checkbox, Radio и SegmentedControl добавляют нативные inputs автоматически; их HiddenInput-слоты не экспортируются. У Switch и Select отдельные hidden input/select части остаются явными.

| Семейство | Публичный API и применение |
| --- | --- |
| Button, FlexButton, Tappable, Chips (`Chips.Item`), Link | Кнопки, кликабельные области, выбор чипов и ссылки |
| InlineInput, Input, Textarea, Field, CharacterCount | Поля ввода, подписи, валидация и счётчик символов. У всех трёх редакторов есть `Root`, `AddonStart`, `AddonEnd` и `ClearTrigger` |
| Checkbox, Radio, Switch | Контролируемый выбор и hidden input |
| Tabs, Accordion, SegmentedControl, Select, Select.CustomItem, Dropdown | Клавиатурная навигация Ark; у Select коллекция элементов и портал |
| Breadcrumbs, Cell, List, List.Item, NavBar, TabBar | Списки и составная навигация; Figma Cell Addon Start/End представлены через `Cell.Addon` |
| Slider, Progress | Значение диапазона и индикатор прогресса |
| Fullscreen, Modal, Popup, Tooltip, Tooltip.Panel, Toast, Snackbar, NotificationProvider | Drawer bottom sheet, dialog, tooltip и уведомления с порталом |
| Board, Shape, Image, Badge, Pimple, RichIcon, Icon, SemanticText, Typography, Markdown, Separator, Skeleton, Loader | Текст, иконки, статус и вспомогательные визуальные части |

Инвентарь Figma содержит 66 семейств и 1837 вариантов. Storybook группирует примеры по публичным семействам, а служебные части Accordion Button, Input/Cell Addons и Segment показывает внутри владельцев; Main Layout исключён: [список Figma → API → Storybook](ui-component-catalog.md). Раздел **Primitives** содержит базовые элементы, **Compositions** — составные поля, группы и оболочки. Сервисные варианты Nav Bar Start/Center/End находятся в историях одного NavBar. `components.items` определяет пути токенов, а Storybook группирует API по его роли: например, `phone-field` сохраняется в данных проекта, а номер телефона собирается через `Field.Control` и `Input.Root type="tel"`. Segment существует только как внутренний рецепт: публичный API — `SegmentedControl.Item` и `Item.Content`, `Item.Label`, `Item.Control` и другие его части. `Dropdown.Root` — интерактивное меню с `Trigger`, `Positioner`, `Content`, `Item`; Select демонстрирует реальное открытие и выбор. Для структуры частей и интерактивных примеров откройте соответствующую историю в Storybook. `Modal` основан на Ark Drawer, `Popup` — на Ark Dialog. Оба используют `Portal`, `Backdrop`, `Positioner`, `Content`, `Header`, `Body`, `Footer`, `Title`, `Description` и `CloseTrigger`; `Modal` также даёт `Grabber` и `GrabberIndicator` для нижней панели. Располагайте заголовок в `Header`, основной контент в `Body`, действия в `Footer`. Поведение фокуса, Escape и клавиатуры проверяется отдельными browser-тестами.

`Markdown.Heading1`…`Heading5`, `Paragraph` и `Image` выбирают вариант `tag` (`h1`…`h5`, `paragraph`, `image`) по типу элемента. Это соответствует путям `components/markdown/variants/tag/...` в контракте; прежний вариант `size=h1` больше не используется. `<SemanticText as="p" variant="paragraph-m">Текст</SemanticText>` применяет типографику и отступы одного из 16 вариантов к самому абзацу. `NavBar.Center variant="prominent"` использует `semantic.header-m.accent`, обычный `default` — `semantic.header-xs.accent`; `custom` и `empty` не назначают типографику содержимому. `Typography` принимает полный путь пресета из `semantic.typography`, например `<Typography preset="compact.300.accent">Акцент</Typography>`, и сразу применяет его font-family, font-size, font-weight, line-height и letter-spacing. Допустимые значения `preset` запекаются при генерации типов из контракта, а CSS-классы приходят из той же генерации; `Typography` допускает общие style props. В `Select.Item` приложение передаёт произвольные дочерние элементы. Для доступного имени используйте `Select.ItemText`, для индикатора выбора — `Select.ItemIndicator`. При необходимости вложите `Cell.Root` с `Cell.Addon` и `Cell.Content` самостоятельно. У `Select.CustomItem` применяется отдельный рецепт проекта `select-custom-item`.

`preset` тоже принимает media-условия на `Typography` и текстовых частях компонентов: `<Typography preset={{ base: 'compact.300.default', md: 'semantic.header-xs.accent' }}>Заголовок</Typography>`. Тот же объект можно передать `Popup.Title`; для групповой записи допустимо `md={{ preset: 'semantic.header-xs.accent', fontSize: '32px' }}`. Явный `fontSize` и другие style props переопределяют соответствующие свойства пресета в указанном режиме.

`NavBar` собирается из `NavBar.Root` (элемент `<nav>`) и необязательных `NavBar.Start`, `NavBar.Center`, `NavBar.End`. Содержимое слотов задаёт приложение: например, в `Start` поместите кнопку возврата, в `Center` заголовок, в `End` кнопку действия. Отдельных `NavBarStart`, `NavBarCenter` и `NavBarEnd` нет; сами слоты не создают кнопки и не назначают им обработчики.

### Поле и его содержимое

У `Input`, `InlineInput` и `Textarea` четыре публичные части. `Root` создаёт редактор и принимает его нативные свойства, обработчики и `ref`. Свойства размера и оформления задают внешний вид всего поля. В `AddonStart` и `AddonEnd` можно поместить текст, SVG-иконку или действие. `ClearTrigger` очищает поле и возвращает фокус в редактор.

Для перехода со старой версии перенесите свойства вложенного редактора прямо на `Root`, удалите дополнительную обёртку содержимого и замените префикс и постфикс строчного поля на `AddonStart` и `AddonEnd`. Слои макета отвечают за оформление. Браузер рисует текст, каретку и `::placeholder` внутри нативного элемента.

`Field.Root` передаёт размер и состояния `disabled`, `required`, `readOnly` и `error` вложенному редактору. Поместите в `Field.Control` нужный `Input.Root`, `InlineInput.Root` или `Textarea.Root`. Общие свойства ввода можно задать на `Field.Control`. Собственные свойства вложенного редактора имеют приоритет.

У `Input`, `InlineInput` и `Textarea` перенесите пропсы и `ref` с прежнего редактора прямо на `Root`. Для боковых элементов используйте `AddonStart` и `AddonEnd`. `asChild` поддерживают аддоны и `ClearTrigger`. У корня есть собственный нативный редактор. Внешние иконки можно передавать как содержимое аддона. Для подписи и валидации по-прежнему доступен `Field.Control`.

```tsx
<Input.Root
  aria-label="Код"
  inputMode="numeric"
  mask="9999.99.9999"
  placeholder="9999.99.9999"
  showMask
  defaultValue="55"
>
  <Input.ClearTrigger>Очистить</Input.ClearTrigger>
</Input.Root>
```

В этом примере редактор содержит `55`, а подсказка показывает оставшиеся позиции `99.99.9999`. Для маски `AA-9999` она покажет `AA-9999` в пустом поле и `-9999` после двух букв. Подсказка доступна для строковых масок и по умолчанию выключена. Если у пустого поля есть `placeholder`, сначала виден он. Подсказка исчезает при заполнении всех позиций. В паролях она отключена. При выравнивании по центру или по концу строки редактор оставляет место для подсказки и сохраняет направление текста. Опишите формат через `aria-describedby` для пользователей экранных дикторов.

`Field.Root required` передаёт редактору нативное свойство `required`. Если нужна видимая пометка, добавьте её в текст `Field.Label`. В примере телефона маска `+9 999 999 99 99` принимает одну цифру кода страны и десять цифр номера.

```tsx
import { CloseIcon } from '@sambl/icons';
import { Button, CharacterCount, Field, Input } from '@sambl/ui';
import { useState } from 'react';

function ProjectNameField() {
  const [value, setValue] = useState('');
  const error = value.trim().length < 3 ? new Error('Введите хотя бы три символа') : null;
  return (
    <Field.Root size="600" error={error}>
      <Field.LabelRow>
        <Field.Label>Имя проекта</Field.Label>
        <Field.LabelEnd>До 32 символов</Field.LabelEnd>
      </Field.LabelRow>
      <Field.Control maxLength={32}>
        <Input.Root
          placeholder="Введите название"
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
        >
          <Input.ClearTrigger asChild>
            <Button.Root size="200" variant="secondary" intent="neutral" type="button" aria-label="Очистить имя проекта">
              <Button.Icon><CloseIcon aria-hidden="true" /></Button.Icon>
            </Button.Root>
          </Input.ClearTrigger>
        </Input.Root>
      </Field.Control>
      <Field.Supporting>
        <Field.SupportingStart>
          {({ error }) => error instanceof Error ? error.message : 'Видно участникам команды'}
        </Field.SupportingStart>
        <Field.SupportingEnd><CharacterCount /></Field.SupportingEnd>
      </Field.Supporting>
    </Field.Root>
  );
}
```

В `Field.Supporting`, `Field.SupportingStart` и `Field.SupportingEnd` можно передать содержимое или функцию. Из контекста доступны `value`, `count`, `maxLength`, `disabled`, `readOnly`, `required`, `invalid` и исходное значение `error`. Для объекта своего валидатора проверьте его тип перед чтением `message`. При ошибке редактор ссылается на `SupportingStart` через `aria-errormessage`.

`CharacterCount` берёт длину отображаемого текста, `maxLength` и состояние ошибки из ближайшего `Field.Root`. Задайте `count`, `total` или `error` для независимого управления соответствующим параметром. Счётчик можно использовать отдельно, например `<CharacterCount count={12} total={32} error={false} />`.

`Input.ClearTrigger` по умолчанию появляется у заполненного редактируемого поля. Свойство `visible` управляет видимостью. Передайте текст, иконку с `aria-label` на кнопке или собственную кнопку через `asChild`. После очистки фокус возвращается в редактор. Для отмены действия вызовите `event.preventDefault()` в `onClick` триггера.

Если подпись скрыта, передайте `aria-label` или `aria-labelledby` редактору. В документации переключатели подписи и пояснений отделены от настроек самого редактора. Примеры поиска и пароля помещают иконку и действие в `Input.AddonStart` или `Input.AddonEnd`. Оба используют слой `addon` с собственным `gap`.

Без `mask` компоненты `Input.Root`, `InlineInput.Root` и `Textarea.Root` принимают обычный текст. В маске `AA-9999` первые два места занимают буквы Unicode, остальные четыре — цифры от 0 до 9. Например, `ЯБ1234` превращается в `ЯБ-1234`. Символ `*` принимает букву или цифру, `#` означает сам знак решётки. Чтобы вставить буквальный `A` или `9`, экранируйте его обратной косой чертой. Через `onValueChange` можно получить отформатированную строку.

Свойство `showMask` включает подсказку для строковой маски. В примере после ввода `55` виден остаток `99.99.9999`. В значение формы попадёт только `55`. `placeholder` показывает полный формат, даже когда подсказка выключена. Чтобы экранный диктор мог объяснить формат, укажите его в подписи или связанном описании.

```tsx
<Input.Root
  name="code"
  aria-label="Код из десяти цифр, четыре, две и четыре"
  mask="9999.99.9999"
  placeholder="9999.99.9999"
  showMask
/>
```

```sh
pnpm sambl-ui-gen code field --input example=controlled --part ClearTrigger --part SupportingEnd
pnpm sambl-ui-gen code textarea --input example=controlled
pnpm sambl-ui-gen code field --input example=password
pnpm sambl-ui-gen code field --input example=search
pnpm sambl-ui-gen code field --input example=phone
pnpm sambl-ui-gen code field --input example=validation
pnpm sambl-ui-gen code input --input example=currency
pnpm sambl-ui-gen code inline-input --input example=masked --prop showMask=true
pnpm sambl-ui-gen code chips --set intent=neutral --part-prop Item.intent=brand
pnpm sambl-ui-gen code button --prop loading=true
pnpm sambl-ui-gen code input --prop invalid=true --prop readOnly=true
```

`Chips.Root` передаёт `size` и `intent` каждой `Chips.Item`. Допустимые `intent` — `brand` и `neutral`, варианты `layout` — `wrap` и `single-row`. Собственный `intent` элемента имеет приоритет перед групповым. `backgroundColor` задаёт фон напрямую. В примере `pnpm sambl-ui-gen code chips --set intent=neutral --input example=background` цвет текста передан в `Chips.Item.Content` вместе с парным цветом фона из темы. Подписи Checkbox и Radio задавайте внутри соответствующего label через Typography рядом с Control. Иконки передаются как children. Пример `pnpm sambl-ui-gen code icon --input example=packs` показывает все иконки `@sambl/icons` с именами экспортов. Для примера `example=project` нужен локальный сгенерированный модуль `./icons`. Подробные команды есть в UI Reference → Icon → Icons Generator.

Внутри `Checkbox.Control` поместите `<Checkbox.Indicator />` для встроенной SVG-галочки. Для смешанного состояния добавьте `<Checkbox.Indicator indeterminate />`. Свой SVG-контур можно передать дочерним элементом индикатора.

Внутри `Radio.ItemControl` поставьте `<Radio.Indicator />`. У выбранного пункта `Icon` отрисует круг в центре SVG. Для замены передайте готовую иконку, например `<Radio.Indicator><CheckIcon /></Radio.Indicator>`, или свой `<svg>` с собственным `viewBox`. Можно передать и отдельный `<path>` в координатах `0 0 24 24`. Размер SVG задаёт токен `radio.size.[size].icon.size` для текущего `Radio.Root`. Цвет стандартного круга наследуется через `currentColor`. По умолчанию `ref` указывает на `SVGSVGElement`. Для текстового маркера задайте HTML-элемент явно, например `<Radio.Indicator as="span">✓</Radio.Indicator>`.

Для числового ввода передайте в `mask` параметры `Intl.NumberFormat`. Свойство `locale` выбирает разделители и названия. `onNumberChange` возвращает число или `null` при пустом вводе. По умолчанию единица измерения или символ валюты выводится рядом с редактором.

```tsx
<Input.Root
  size="600"
  aria-label="Объём"
  mask={{ style: 'unit', unit: 'kilobyte' }}
  locale="ru-RU"
  symbolPlacement="end"
  defaultValue={1536}
  onNumberChange={(value) => console.log(value)}
/>
```

`Icon` — базовый SVG-компонент для пиктограмм: по умолчанию его ширина и высота равны `1em`; `size`, `width` и `height` можно задать явно. Он не создаёт фон и форму Rich Icon. Для такого оформления используйте `RichIcon.Root` с `shape="squircle" | "circle" | "rectangle"` и вложенными `RichIcon.MaskedContent`, `RichIcon.Graphic`, при необходимости `RichIcon.Stroke`. `Loader` собирается из `Root`, `Track` и `Indicator`; Indicator отображает вращающуюся SVG-дугу поверх отдельного трека. Размер и цвета этих частей приходят из рецепта и контракта.

Вариант Loader `on-tone` предназначен для размещения на поверхности соответствующего тона, которую задаёт приложение. Сам Loader не добавляет фон. Storybook оборачивает только `on-tone` и соответствующий `static` пример в контрастную поверхность; у `tone` фон прозрачный. Толщина track и indicator выражена в CSS-пикселях и не масштабируется вместе с диаметром.

У RichIcon нет `stroke` или `strokeWidth` по умолчанию. Если нужна обводка формы, добавьте `<RichIcon.Stroke stroke="currentColor" strokeWidth={2} />`. Эти свойства можно задать и на `Root`: они передаются только в `Stroke`, не наследуются внутренней пиктограммой. Толщина обводки не масштабируется вместе с размером контейнера. Свойства графики задавайте отдельно на `RichIcon.Graphic` или SVG-иконке.

`shape` на `Root` принимает также объект `{ path, viewBox? }` с замкнутым SVG-контуром; по умолчанию `viewBox` равен `0 0 80 80`. Маска фона, изображения и обводка используют один контур. Отдельная форма у `Stroke` не задаётся. Примеры **Rich Icon / Custom Stroke** и **Custom Shapes** показывают сплошную обводку формы, фон без обводки и изображение внутри произвольной маски.

У `InlineInput.Root` минимальная высота равна исходной высоте строки. По мере заполнения редактора текст размера 600 и выше уменьшается до 50%, размера 500 — до 70%. Размер 400 остаётся неизменным. При удалении текста или увеличении ширины шрифт восстанавливается.

`InlineInput.Root` начинает с одной строки. Когда шрифт достигает минимального размера, текст автоматически переносится. Если нужен нативный однострочный редактор, например `type="number"`, задайте `as="input"`. Свяжите редактор с подписью или передайте `aria-label`.

У всех трёх редакторов `symbolPlacement="start"` выбирает `AddonStart`, а `symbolPlacement="end"` выбирает `AddonEnd`. Внутри `Field.Control` настройте свойство на дочернем редакторе. Режим `"inline"` оставляет обозначение в редактируемой строке, как его форматирует `Intl.NumberFormat`.

Без `symbolPlacement` компонент использует единственный переданный слот. Если есть оба слота и только один из них принимает функцию, он получает приоритет. В остальных случаях по умолчанию выбирается конец. Недостающий слот создаётся автоматически. Функция в любом из слотов получает `intlUnit` и итоговое значение `symbolPlacement`, в том числе в режиме `inline`. Её результат заменяет автоматическую подпись в этом слоте. Если единицу используют обе функции, проверьте позицию перед выводом, чтобы не дублировать подпись.

Для серверного рендеринга размещайте аддоны непосредственно в `Root`.

```tsx
<InlineInput.Root
  aria-label="Масса"
  mask={{ style: 'unit', unit: 'kilogram' }}
  locale="ru-RU"
>
  <InlineInput.AddonStart>
    {({ intlUnit, symbolPlacement }) =>
      symbolPlacement === 'start' ? <strong>{intlUnit}</strong> : null
    }
  </InlineInput.AddonStart>
  <InlineInput.AddonEnd>
    {({ intlUnit, symbolPlacement }) => symbolPlacement === 'end' ? intlUnit : null}
  </InlineInput.AddonEnd>
</InlineInput.Root>
```

```tsx
<InlineInput.Root
  size="600"
  aria-label="Вес в килограммах"
  mask={{ style: 'unit', unit: 'kilogram' }}
  locale="ru-RU"
  symbolPlacement="start"
  placeholder="0"
/>
```

В `Textarea.Root` можно добавить `Textarea.AddonStart` и `Textarea.AddonEnd` по сторонам текста. Оба элемента необязательны. Каждый по умолчанию выровнен по верху редактора (`flex-start`). Для одного или обоих аддонов задайте `alignSelf="center"` или `alignSelf="flex-end"`, чтобы расположить их по центру или у нижнего края. Задайте `rows={5}` для фиксированной высоты или `autoResize` для роста без ограничения. В этом примере поле растёт от одной до пяти строк, затем появляется вертикальная прокрутка. `Field.Control` связывает редактор с подписью и передаёт ограничение длины. Счётчик внутри поля получает значение из контекста.

```tsx
<Field.Root size="600">
  <Field.Label>Комментарий</Field.Label>
  <Field.Control maxLength={280}>
    <Textarea.Root rows={1} maxRows={5} placeholder="Добавить комментарий">
      <Textarea.AddonEnd><CharacterCount /></Textarea.AddonEnd>
    </Textarea.Root>
  </Field.Control>
</Field.Root>
```

Для уведомлений создайте store через `createToaster`, передайте его в `NotificationProvider` и отрисуйте каждую запись через `Toast.Root` или `Snackbar.Root`. Вызов `toaster.create({ title })` добавляет уведомление. Поместите `<Toast.Label>{item.title}</Toast.Label>` в `Toast.Root`. Перед подписью можно добавить `Toast.Icon` со своей иконкой или `RichIcon.Root size="400"`. Только при наличии иконки справа от подписи появится дополнительный отступ. `Snackbar.Content` содержит внешний `RichIcon.Root size="600"` и вертикальную группу `Snackbar.MessageGroup` → `Snackbar.TextList` → `Snackbar.Message`/`Snackbar.Description`; действия располагаются в `Snackbar.Actions`, закрывающая кнопка — в `Snackbar.CloseTrigger`. Рабочий пример есть в истории **Content and notifications / Toast and Snackbar**. Для `Select.CustomItem` передайте тот же `item` из `createListCollection`, что и в `Select.Root`, и разместите его в `Select.Content`.

## Иконки

Путь `@sambl/icons/mono` содержит одноцветные иконки, `@sambl/icons/color` содержит цветные. Корневой путь `@sambl/icons` объединяет оба набора. Для одной иконки используйте именованный импорт.

```tsx
import { PlusIcon } from '@sambl/icons/mono';
import { LogoSamblColorIcon } from '@sambl/icons/color';
```

В справочнике выберите All packs, Monochrome или Color. Команды `pnpm sambl-ui-gen code icon --input example=mono` и `pnpm sambl-ui-gen code icon --input example=color` создают галерею с импортом только выбранного набора.

`@sambl/icons` генерируется пакетом `@sambl/icons-generator` из двух папок: `raw-icons/mono` и `raw-icons/color`. В монохромном режиме краски SVG заменяются на `currentColor`, и цвет задаётся через CSS `color` на компоненте или предке. Цветные SVG генерируются с сохранением исходных красок через `--color-mode preserve`:

```sh
pnpm --filter @sambl/icons generate
node packages/icons-generator/dist/cli.js \
  --input ./raw-icons/color --output ./src/icons/color --color-mode preserve
```

Вторую команду применяйте в **своём** пакете и с нужными путями; `@sambl/icons generate` уже запускает оба режима для своих папок. Пакет включает пиктограммы и логотипы со страницы Icons в Figma, а также сохранённые ранее совместимые иконки. Экспорты перечислены в `packages/icons/src/icons/mono/index.ts` и `packages/icons/src/icons/color/index.ts`. Входные SVG обрабатываются генератором до React-компонентов на базе `Icon` из `@sambl/ui`; они сохраняют исходную геометрию, а одноцветные иконки наследуют внешний `color`.
