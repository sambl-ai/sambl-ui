# SamblProvider в Next.js

`withSamblUi()` готовит конфигурацию для App Router и Pages Router в Next.js. Генерация выполняется при чтении `next.config`, поэтому работает с Turbopack и webpack. В клиентское приложение передаётся обычный модуль с данными и CSS. Для примера ниже нужны React, React DOM, Next.js, `@sambl/ui` и `@sambl/ui-config`. `@sambl/icons` установите, если используете иконки из стандартного пака.

```sh
pnpm add @sambl/ui @sambl/ui-config
```

## Подключите генерацию

Создайте `next.config.ts` или `next.config.mjs` в корне приложения.

```ts
import { withSamblUi } from '@sambl/ui-config/next';

export default withSamblUi();
```

Если в проекте уже есть настройки, передайте их первым аргументом. Подойдут объект и функция, включая асинхронную. Во втором аргументе можно явно задать каталог приложения, платформу, входные JSON и выходные файлы.

```ts
import { withSamblUi } from '@sambl/ui-config/next';

export default withSamblUi(
  { reactStrictMode: true },
  {
    platform: 'web',
    contract: 'design/contract.json',
    config: 'design/config.json',
    runtimeOut: 'src/sambl-config.ts',
    typesOut: 'src/sambl.d.ts',
  },
);
```

Без настроек генератор ищет `sambl.contract.json` и `sambl.config.json` в каталоге приложения. По умолчанию это рабочий каталог процесса. При запуске из корня монорепозитория укажите `root: 'apps/site'` вторым аргументом. Остальные пути отсчитываются от `root`. Для встроенного дизайна оба JSON можно пропустить. Чтобы разложить входные файлы из экспорта редактора, один раз выполните [инициализацию проекта](./ui-config-init.md).

```sh
pnpm sambl-ui-config init ./project.contract.json
```

| Структура приложения | Модуль | Декларации | Импорт из провайдера |
| --- | --- | --- | --- |
| Есть `src/` | `src/sambl-config.ts` | `src/sambl.d.ts` | `../sambl-config` из `src/app/providers.tsx` |
| Есть `app/`, нет `src/` | `app/sambl-config.ts` | `app/sambl.d.ts` | `./sambl-config` из `app/providers.tsx` |
| Только `pages/` в корне | `sambl-config.ts` | `sambl.d.ts` | `../sambl-config` из `pages/_app.tsx` |

## Подключите провайдер

В App Router корневой layout может остаться серверным компонентом. Разместите провайдер с контекстом и интерактивную кнопку в [клиентских компонентах](https://nextjs.org/docs/app/getting-started/server-and-client-components). Код провайдера сам импортирует конфигурацию. Next.js монтирует приложение и выполняет гидратацию.

`app/providers.tsx`

```tsx
'use client';

import type { ReactNode } from 'react';
import { SamblProvider } from '@sambl/ui';
import config from './sambl-config';

export function Providers({ children }: { children: ReactNode }) {
  return <SamblProvider config={config}>{children}</SamblProvider>;
}
```

`app/layout.tsx`

```tsx
import type { ReactNode } from 'react';
import { Providers } from './providers';

export const metadata = { title: 'Sambl and Next.js' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

`app/counter.tsx`

```tsx
'use client';

import { useState } from 'react';
import { PlusIcon } from '@sambl/icons';
import { Button } from '@sambl/ui';

export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <Button.Root size="700" onClick={() => setCount((value) => value + 1)}>
      <Button.Icon><PlusIcon aria-hidden="true" /></Button.Icon>
      <Button.Label>{'Added ' + count}</Button.Label>
    </Button.Root>
  );
}
```

`app/page.tsx`

```tsx
import { Counter } from './counter';

export default function Page() {
  return (
    <main>
      <h1>Sambl and Next.js</h1>
      <Counter />
    </main>
  );
}
```

## Pages Router

Для приложения с каталогом `pages/` в корне подключите тот же модуль в `pages/_app.tsx`. Обёртка `withSamblUi()` остаётся в `next.config`.

```tsx
import type { AppProps } from 'next/app';
import { SamblProvider } from '@sambl/ui';
import config from '../sambl-config';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <SamblProvider config={config}>
      <Component {...pageProps} />
    </SamblProvider>
  );
}
```

## Запуск и проверка типов

Из корня Next.js запустите `pnpm next dev`. При первом запуске обёртка создаст модуль и декларации, затем будет следить за изменениями маршрутов, импортов, контракта и настроек. Если в коде страницы изменится размер кнопки, генератор обновит CSS для её размера. Список допустимых размеров в декларациях останется полным. Во время разработки ошибки генерации выводятся в терминал. Исправьте исходный файл и сохраните его повторно.

Для проверки типов на чистой копии проекта с Next.js 16 выполните следующие команды. `next typegen` также читает конфигурацию сборки.

```sh
pnpm next typegen
pnpm tsc --noEmit
```

В production достаточно обычных команд Next.js.

```sh
pnpm next build
pnpm next start
```

Сборка дожидается генерации. При запуске готового приложения `next start` использует собранные файлы. Исходные JSON на сервере для этого не нужны. Сгенерированные файлы можно добавить в `.gitignore` и исключить из автоформатирования. Генератор сохраняет файлы только при изменении содержимого и не перезаписывает ручные правки.

## Какие компоненты попадут в конфигурацию

Генератор обходит файлы маршрутов Next.js и их зависимости. Для App Router он учитывает страницы, layout, шаблоны, обработчики ошибок и другие специальные файлы. Для Pages Router он включает также `_app` и `_document`, пропуская `pages/api`. Учитываются `pageExtensions`, `typescript.tsconfigPath`, алиасы `paths`, реэкспорты и динамические импорты со строковыми путями. Исходники могут лежать за пределами `app` или `pages`.

Файлы тестов, историй и документации вне графа импортов не добавляют стили. Импортированный из приложения пример считается используемым. Анализ работает на уровне файлов, поэтому импорт через общий файл реэкспортов может захватить дополнительные компоненты. Все маршруты получают общую выборку стилей. Для маршрутов `.md` и `.mdx` укажите соответствующие `pageExtensions` в [настройках Next.js для MDX](https://nextjs.org/docs/pages/guides/mdx). Для анализа страницы и импортированных MDX-файлов Sambl использует доступный в проекте [компилятор MDX](https://mdxjs.com/packages/mdx/) и разбирает JSX без выполнения страницы. Установите `@mdx-js/mdx` или используйте `@mdx-js/loader`, который уже включает компилятор. Если компилятор недоступен или нужен особый синтаксис плагинов, вы увидите предупреждение. Для таких страниц, компонентов из внешнего MDX-провайдера, нестандартных алиасов и путей, вычисляемых только во время исполнения, добавьте компоненты и токены явно.

```ts
export default withSamblUi({}, {
  components: ['Button'],
  tokens: ['spacing:100'],
  presets: ['text.300.default'],
});
```

Для явно добавленного компонента сохраняются все сочетания вариантов. Если нужен весь встроенный дизайн для web, можно импортировать `config` из `@sambl/ui-config/web` и обойтись без обёртки. Этот импорт не читает локальный контракт.

## Chrome DevTools и подключение рабочей папки

В режиме разработки Next.js может отвечать на запрос `/.well-known/appspecific/com.chrome.devtools.json`. В поле `workspace.root` находится каталог проекта, который [DevTools предлагает подключить](https://developer.chrome.com/docs/devtools/automatic-workspaces) для сохранения правок из браузера.

Если Chrome выводит `Can't add file system: <illegal path>`, проверьте этот путь. Например, Chromium [блокирует доступ к каталогу `~/.codex`](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/chrome/browser/file_system_access/chrome_file_system_access_permission_context_unittest.cc). Создайте приложение в обычном каталоге проектов, например `~/work/my-app`, и перезапустите dev-сервер оттуда. Если редактирование из DevTools не требуется, подключение можно пропустить. Это предупреждение само по себе не мешает рендерингу приложения.
