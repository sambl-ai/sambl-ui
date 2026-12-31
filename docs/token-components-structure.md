# Компонентные токены: dimensions, variants и states

Схема, валидация, резолвер и компилятор используют одну модель компонентов.

Все правила этого документа одинаково применяются к `components.items` и `components.shared`, включая dimensions, selectors, states, слои, размеры, валидацию и порядок разрешения правил. В Figma этим разделам соответствуют префиксы `components/` и `shared-components/`. Shared-компоненты не используют отдельную legacy-модель. Пока дизайнер обновляет shared-components в исходной библиотеке, расхождения её путей с этим документом не меняют контракт.

## Категории и имена в Figma

В **Components → Categories** задайте название раздела. При создании редактор генерирует новый ID, даже если такое название уже использовалось. Переименование и изменение порядка сохраняют ID. Реестр `components.categories` хранит записи по ключу без префикса. Компоненты в `items` и `shared` ссылаются на них через `categoryID:<id>`. Уникальное целое число `order` от 1 задаёт положение слева направо в Figma и сверху вниз в документации.

Раздел Unsorted с ID `e0868887` можно переименовать и переместить, но нельзя удалить. При удалении другого раздела все его компоненты получают ссылку `categoryID:e0868887`. Компонент без категории также отображается в этом разделе. Проект без реестра открывается с одним разделом Unsorted. При импорте старого проекта ключи и ссылки `category:…` преобразуются вместе. Повторный импорт того же проекта даёт те же ID.

Фрагмент стартового контракта для поля и выбора чипов

```json
{
  "components": {
    "categories": {
      "0ae037f8": { "name": "Fields", "order": 2 },
      "9946bae9": { "name": "Selection", "order": 3 },
      "e0868887": { "name": "Unsorted", "order": 10 }
    },
    "shared": {
      "field-shell": {
        "category": "categoryID:0ae037f8",
        "layers": { "root": { "figmaNaming": "Field Wrapper" } }
      }
    },
    "items": {
      "chips": {
        "category": "categoryID:9946bae9",
        "layers": { "root": {}, "item": { "extends": "components.items.chip" } }
      }
    }
  }
}
```

В редакторе слоя **Figma name** меняет имя в макете. Чтобы вернуть имя по умолчанию, очистите поле. Для `root` переименование относится к компоненту, для вложенного слоя — к этому слою. Пути токенов и экспортируемые имена React остаются прежними. Например, `Field` использует `shared.field-shell` и соответствует `Field Wrapper` в Figma. В документации `Field` и `CharacterCount` используют категорию общего шаблона поля. Собственный рецепт проекта имеет приоритет.

Для `Chips` и `SegmentedControl` внутренний `item` ссылается на `chip` и `segment` соответственно. В Figma это самостоятельные мастера с экземплярами в группе. В React они доступны как `Chips.Item` и `SegmentedControl.Item`. У `Input` оба боковых слота используют один слой `addon`. Интервал внутри слота задаёт `size.<size>.addon.gap`, интервал между частями всего поля — `size.<size>.root.gap`.

## Композиция слоёв

Дескриптор слоя может ссылаться через `extends` на **полный компонент** из `components.items` или `components.shared`, например `"layers": { "item": { "extends": "{components.items.segment}" } }`. Каноническая запись использует фигурные скобки; старая запись без скобок также поддерживается. Ссылка заканчивается именем компонента, а не путём к его `size`, `theme` или отдельному слою. Циклы и отсутствующие компоненты отклоняются validation.

Resolver возвращает всю анатомию дочернего компонента: его `root` становится слоем `item` родителя, а `label`, `icon` и другие дочерние слои — `item.label`, `item.icon` и так далее. Если оба компонента поддерживают выбранный размер, `size` передаётся дочернему; передаются также применимые дочерние dimensions, theme и состояния. При отсутствии соответствующего размера дочерний компонент использует собственные правила без подстановки фиктивного размера.

Генератор `@sambl/ui-config` оставляет CSS дочернего компонента в **его собственном рецепте**. Рецепт родителя содержит только собственные стили; `metadata.recipes[].compositions` и файл `sambl/compositions.ts` связывают слот родителя с ключом дочернего рецепта. При рендеринге дочернего компонента ему нужен его recipe class, иначе его стили не применятся. `layers.extends` не копирует токены в родительские Figma Variables и не создаёт публичный variant prop.

## Модель

У компонента есть три разные сущности, которые не следует смешивать:

- **dimensions** — metadata контракта: допустимые устойчивые props компонента, например `variant`, `intent` или `appearance`;
- **variants** — token rules для выбранной комбинации dimensions; в contract это `theme.default.variants`, а в Figma — дерево `variants/...`;
- **states** — временный или вычисляемый контекст, например `interaction=hover`, `selection=checked` или `validation=error`.

Например, Button может объявлять dimensions `variant: primary | secondary | tertiary` и `intent: brand | neutral | positive`; Checkbox — `appearance: filled | unfilled`; Input может не иметь dimensions вовсе. При этом `selection: checked | unchecked | indeterminate` и `validation: valid | error` остаются обычными именованными state-группами — отдельная общая сущность `value state` не нужна.

`dimensions` не создают токены и не являются веткой хранения значений. Они валидируют product API и определяют, какие selectors допустимы в `variants` и `states`. Необъявленная dimension не получает synthetic `base` или `default`.

## Форма контракта

`components.items` и `components.shared` могут объявлять `dimensions` и `dimensionOrder`. Наличие `dimensions`, в том числе `{}`, включает новую проекцию. Отсутствие поля сохраняет имена и структуру существующего компонента.

- `dimensions` перечисляет реальные оси и допустимые значения: например, Button использует `variant` и `intent`, Checkbox — `appearance`.
- `dimensionOrder` содержит каждую объявленную ось ровно один раз и задаёт порядок групп в Figma.
- `theme.default.base` содержит общий рецепт слоёв; `theme.default.variants` — плоскую карту dimension-селекторов.
- `states` содержит плоскую карту смешанных dimension/state-селекторов. Каждое правило обязано содержать хотя бы одно условие из `components.stateSchema.groups`.
- Ветка правила — карта `layer → property → TokenLeaf`. Значение может быть literal, reference, composite или modes согласно общей схеме токенов. Правила не копируют готовые комбинации целиком.
- Визуальные режимы `light/dark` задаются внутри значений токенов через коллекцию `theme`; у новой модели рецепт находится в `theme.default`.

Пример фрагмента компонента при объявленной state-группе `interaction` со значением `hover`:

```json
{
  "dimensions": {
    "variant": ["primary", "secondary"],
    "intent": ["brand", "neutral"]
  },
  "dimensionOrder": ["variant", "intent"],
  "theme": {
    "default": {
      "base": {
        "root": { "border-width": { "type": "number", "value": 1 } }
      },
      "variants": {
        "variant=secondary|intent=brand": {
          "root": { "background-color": { "type": "color", "value": "#FFFFFF" } }
        }
      }
    }
  },
  "states": {
    "interaction=hover": {
      "root": { "border-color": { "type": "color", "value": "#111111" } }
    },
    "variant=secondary|intent=brand|interaction=hover": {
      "root": { "background-color": { "type": "color", "value": "#EEEEEE" } }
    }
  }
}
```

`selection=checked`, `selection=indeterminate` и `validation=error` — обычные именованные states. Отдельная общая сущность `value state` не нужна. Имена dimension-групп произвольны, но не пересекаются с state-группами. Необъявленные оси/значения, повторные условия и невалидные сегменты дают ошибку validation. Сегменты используют буквы, цифры, `_` и `-`.

## Разрешение правил

```ts
const resolve = createComponentTokenResolver(contract);
const result = resolve('button', {
  size: '400',
  dimensions: { variant: 'secondary', intent: 'brand' },
  states: { interaction: 'hover' },
});
```

Создавайте resolver один раз на неизменяемую ревизию контракта. Он индексирует компоненты и правила; повторный вызов рассматривает правила выбранного компонента. Результат содержит `layers`, `matchedRulePaths` и `issues`. Это выбор token leaves, а не материализация alias/modes в конкретные CSS-значения.

Порядок слияния одного `layer/property`:

1. размерная ветка: либо единственный default-размер `size.base.<layer>.<property>`, либо выбранный размер `size.<sizeKey>.<layer>.<property>`;
2. базовый рецепт;
3. совпавшие variant-правила;
4. совпавшие state-правила.

Внутри этапа более специфичное правило, то есть содержащее больше условий, применяется позднее. Перекрывающиеся правила одинаковой специфичности, записывающие одно свойство в одной фазе, запрещены validation. Даже одинаковые значения не устраняют неоднозначность. Независимые свойства разрешены. Порядок JSON-ключей не определяет результат. При ошибках resolver возвращает пустые `layers` и диагностику.

### Пример merge

Для Button с `variant=secondary`, `intent=brand` и `interaction=hover` resolver собирает итог по каждому `layer/property`, а не копирует полную комбинацию токенов:

| Итоговое свойство | Источник правила |
| --- | --- |
| `root/border-width` | `theme.default.base` |
| `root/border-color` | `interaction=hover` |
| `root/background-color` | `variant=secondary|intent=brand|interaction=hover` |
| `content/color` | соответствующее variant- или state-правило, только если оно реально меняет цвет |

Таким образом, общий hover border не нужно повторять для каждого variant/intent. Variant- и state-правила добавляют либо переопределяют только конкретные свойства, которые действительно отличаются.

### Размеры

Размер — отдельная structural axis без dimensions и states. У него есть две взаимоисключающие формы.

Когда у компонента один размер, используется только `base`:

```text
size/
  base/
    root/
      height
      padding-inline
```

Когда у компонента больше одного размера, `base` отсутствует, а size keys лежат непосредственно в `size`:

```text
size/
  400/
    root/
      height
      padding-inline
  500/
    root/
      height
      padding-inline
```

`size.base` — не общие defaults поверх размеров, а единственная size-ветка компонента. Если size keys два или больше, `base` запрещён; resolver выбирает `size[activeSizeKey]`. Следовательно, `base` и size keys — взаимоисключающие формы, а не этапы merge. В обоих случаях после size-ветки сразу идёт layer, затем style property; отдельная группа `layers` не нужна.

`base` — зарезервированный ключ `size`; size key не может иметь это имя. Так resolver определяет форму `size` по schema, а не пытается угадать, является ли произвольная строка размером или слоем.

В JSON любой ключ технически является строкой. Validation может разрешать numeric naming (`"300"`, `"400"`) либо string naming (`"compact"`, `"large"`), но не смешивает эти режимы внутри одного компонента.

## Figma-проекция

Путь содержит только объявленные условия. `base` обозначает общий рецепт без dimension-условий. Несуществующие оси не получают синтетический `default`; суффикс mode collection к новой компонентной проекции не добавляется.

```text
components/modal/size/base/surface/border-radius
shared-components/field-shell/size/base/root/border-width
components/button/variants/base/layers/root/border-width
components/button/variants/variant/secondary/intent/brand/layers/root/background-color
components/button/variants/variant/secondary/intent/brand/states/interaction/hover/root/background-color
components/checkbox/variants/appearance/filled/states/selection/checked/interaction/hover/control/background-color
components/input/variants/base/states/validation/valid/interaction/disabled/label/color
shared-components/control-contained/size/400/frame/height
shared-components/control-contained/variants/base/layers/frame/border-width
```

Порядок dimensions берётся из `dimensionOrder`; state-группы сортируются по возрастанию `priority`, затем по имени. **Имена state-групп остаются в Figma-пути** как пары `group/value`: это соответствует фактической библиотеке, прочитанной 2026-09-13. Предыдущая версия документа предлагала опускать группы; это предложение заменено текущей проекцией.

`layers` и `states` в Figma — опциональные группы внутри той ветки, где есть соответствующие токены. `layers` содержит статичные свойства выбранной ветки; `states` содержит только conditional overrides. Поэтому у `variants/base` или конкретной dimension-комбинации может быть только `layers`, только `states`, обе группы либо ни одной. Внутри `states` после каждой пары `group/value` сразу идёт слой, а style property всегда остаётся последним сегментом пути.

Коллекция определяется значением и его зависимостями: статичное значение попадает в `core`, зависимое от `theme` — в `theme`. Вложенные modes могут создавать branch variables и selector variables по общим правилам компилятора. Canonical token path хранит структуру контракта; Figma ID остаётся только в binding manifest.

## Редактор и существующие проекты

Редактор показывает отдельные вкладки Variants, States и Dimensions. Одновременно редактируется одна ветка правил. Удаление используемого dimension value/axis блокируется; порядок можно менять без создания дубликатов селекторов. При переключении компонента выбирается существующий size/theme.

Существующие компоненты без `dimensions` продолжают использовать прежние named variants и соответствующее Figma naming. Правила структуры размеров при этом обязательны для items и shared. Редактор не добавляет dimension metadata автоматически: сначала нужно привести рецепты к `theme.default` и заменить named keys на объявленные selectors. Обновление starter применяется к новым проектам и не подменяет значения контрактов существующих проектов.

При загрузке сохранённого проекта миграция переводит единственный размер или прямые layer-ветки в `size.base`, переписывает ссылки и metadata paths, переносит ключи binding manifest вместе с Figma IDs. При нескольких размерах старые общие layer-ветки переносятся в base существующих themes; если themes отсутствуют, создаётся `theme.default.base`. Ссылки направляются в прежнюю fallback theme, а отдельные значения не дублируются по размерам. Вложенные legacy-слои получают плоский идентификатор (`addon/wrapper` → `addon-wrapper`), а вложенные helper properties — составное имя (`root/gap/lg` → `root/gap-lg`). Совпадение целевых путей отклоняется, чтобы не перезаписать токены. Значения и именованные варианты не заменяются starter-значениями.

Если общий legacy size-токен и именованный размер задают одно свойство одного слоя, миграция отклоняется с указанием пересечения: перенос в theme.base изменил бы приоритет разрешения. Такой контракт нужно предварительно привести к однозначной структуре.

Смена коллекции выполняется через создание целевой переменной, swap зависимостей и удаление старой после проверки. Постоянные migration aliases для переноса не создаются. Удалённые из контракта управляемые IDs остаются в manifest до подтверждённой очистки Figma.

`Cell` использует `root`, `content` и `addon: { "extends": "{components.shared.cell-addon}" }`. Общий `cell-addon` содержит только `size.base.root.gap`; размеры иконок и лоадеров задаются самими дочерними компонентами. `Segment` сохраняется как внутреннее описание контракта, а публичный React API — `SegmentedControl.Item` и его части.

Публичные варианты генерируются из `dimensions` и именованных `size`; `size.base` всегда общая база, не вариант. Figma axes для состояний, количества детей и заполнения не создают React props. У `SemanticText` принятая контрактная ось `variant` представлена как одноимённый prop; native React `style` остаётся отдельным prop. Типографика и отступы применяются к единственному слою `root` у `SemanticText`. Интерактивные состояния задаются native/Ark props и DOM state attributes.
