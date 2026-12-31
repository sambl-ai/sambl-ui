import { type ComponentProps, createContext, useContext, useEffect, useState } from 'react';
import { recipe as imageRecipe } from '../../generated/recipes/image';
import type { ResponsiveValue } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

type ImageStatus = 'loading' | 'loaded' | 'error';
const ImageContext = createContext<{
  status: ImageStatus;
  setStatus: (status: ImageStatus) => void;
} | null>(null);

const BaseRoot = createRoot('image', 'span', 'root', imageRecipe);
const BaseImage = createPart('image', 'image', 'img');
const BaseFallback = createPart('image', 'fallback', 'span');

type AspectRatio = '1:1' | '2:3' | '3:2' | '16:9' | 'Custom';

function Root({
  aspectRatio = '1:1',
  ...props
}: Omit<ComponentProps<typeof BaseRoot>, 'aspectRatio'> & {
  aspectRatio?: ResponsiveValue<AspectRatio>;
}) {
  const [status, setStatus] = useState<ImageStatus>('loading');
  const recipeVariants = { aspectRatio };
  return (
    <ImageContext.Provider value={{ status, setStatus }}>
      <BaseRoot {...props} {...recipeVariants} data-sambl-image-status={status} />
    </ImageContext.Provider>
  );
}

function Img({ onLoad, onError, ...props }: ComponentProps<typeof BaseImage>) {
  const state = useContext(ImageContext);
  const setStatus = state?.setStatus;
  useEffect(() => {
    setStatus?.('loading');
  }, [props.src, setStatus]);
  return (
    <BaseImage
      {...props}
      onLoad={(event) => {
        state?.setStatus('loaded');
        onLoad?.(event);
      }}
      onError={(event) => {
        state?.setStatus('error');
        onError?.(event);
      }}
    />
  );
}

function Fallback({ children, ...props }: ComponentProps<typeof BaseFallback>) {
  const state = useContext(ImageContext);
  if (state?.status === 'loaded') return null;
  return (
    <BaseFallback {...props} aria-hidden={state?.status === 'loading' ? true : undefined}>
      {children}
    </BaseFallback>
  );
}

export const Image = { Root, Img, Fallback };
