# Слоты составных компонентов `@sambl/ui`

Публичный слот нужен, когда у него есть собственная роль в DOM, поведении Ark или рецепте оформления. Вариант содержимого вроде «иконка», «checkbox» или «custom» сам по себе не требует нового слота: потребитель передаёт нужный React-элемент в существующую область. Это позволяет заменить содержимое без изменения API библиотеки.

| Компонент | Публичные части | Зачем сохранены |
| --- | --- | --- |
| `Tooltip` | `Panel`, `Text`, `Compensation` | `Text` располагает произвольный текст и графику; `Compensation` — отдельный слой из Figma с собственным токенным оформлением. |
| `Cell` | `Root`, `Content`, `Addon` | `Addon` можно поставить до или после `Content`; внутри него размещают любой значок или элемент управления. Размер строки задаёт `Root.size` (`lg` или `md`), размер вложенного элемента — сам вложенный компонент или стилевые пропсы. |
| `List.Item` | `TitleContent`, `Title`, `ValueContent`, `Value` | Два региона независимо распределяют свободное место; `Title` обрезает длинную подпись, `Value` сохраняет своё содержимое. Это намеренно составная структура поверх слоя `root` в контракте. |

Иконку, кнопку или текст передают дочерним элементом. Оси Figma `Variant` и `Addon Size` в историях Cell описывают примеры композиции и не являются пропсами `Cell.Root`.

```tsx
<Cell.Root size="lg">
  <Cell.Addon><MyCheckbox aria-label="Выбрать" /></Cell.Addon>
  <Cell.Content>Название</Cell.Content>
  <Cell.Addon><MyIcon aria-hidden="true" /></Cell.Addon>
</Cell.Root>

<List.Root>
<List.Item>
  <List.Item.TitleContent>
    <MyIcon aria-hidden="true" />
    <List.Item.Title>Название</List.Item.Title>
  </List.Item.TitleContent>
  <List.Item.ValueContent><List.Item.Value>Значение</List.Item.Value></List.Item.ValueContent>
</List.Item>
</List.Root>
```

Та же граница применена к навигации и оверлеям: `NavBar.Root/Start/Center/End` принимает произвольное содержимое, а `Modal.Header`, `Popup.Header` и `Fullscreen.Header` выводят только переданных детей. Если экрану нужен `NavBar`, его явно размещают внутри `Header`. Отдельные `NavBarStart/Center/End` и служебный `MainLayout` не входят в runtime API; их варианты и размерные данные остаются в Figma и токен-контракте как исходная информация. Семантические части Ark (`Dialog.Content`, `Title`, `CloseTrigger` и аналогичные) сохранены, поскольку обеспечивают доступность и управление состоянием.

У `SegmentedControl.Item` есть составные части `Content`, `Label`, `Control` и `HiddenInput`. Количество и положение сегментов следуют порядку дочерних элементов. Ось Figma `Position` служит для просмотра вариантов и не является пропсом компонента; `position` остаётся обычным CSS-пропсом.
