import { Typography, VStack } from '@sambl/ui';
import { CodeBlock } from './code-block';

const next = `'use client';

import NextImage from 'next/image';
import { Image } from '@sambl/ui';

export function Cover() {
  return (
    <Image.Root aspectRatio="3:2">
      <Image.Img asChild>
        <NextImage src="/harbor.jpg" alt="Fishing boats in the harbor" width={900} height={600} sizes="(max-width: 900px) 100vw, 900px" />
      </Image.Img>
      <Image.Fallback>Photo unavailable</Image.Fallback>
    </Image.Root>
  );
}`;
const tanstack = `import { Image } from '@sambl/ui';
import harbor from './harbor.jpg';

export function Cover() {
  return (
    <Image.Root aspectRatio="3:2">
      <Image.Img src={harbor} alt="Fishing boats in the harbor" width={900} height={600} loading="lazy" />
      <Image.Fallback>Photo unavailable</Image.Fallback>
    </Image.Root>
  );
}`;

export function ImageGuide() {
  return (
    <VStack gap="16px">
      <Typography as="h3" preset="text.350.accent">
        Images by framework
      </Typography>
      <p>
        In a Next.js Client Component, pass a single <code>next/image</code> element to{' '}
        <code>Image.Img</code> with <code>asChild</code>. Keep the source, alt text and dimensions
        on NextImage. Next.js handles optimization and Sambl tracks the load state on the same
        image.
      </p>
      <CodeBlock title="Next.js Image" source={next} defer />
      <p>
        TanStack Start has no built-in image optimizer. Import a local file with Vite and pass its
        URL directly to <code>Image.Img</code>. For responsive images, supply <code>srcSet</code>{' '}
        and <code>sizes</code> on the same element.
      </p>
      <CodeBlock title="TanStack Start with Vite" source={tanstack} defer />
    </VStack>
  );
}
