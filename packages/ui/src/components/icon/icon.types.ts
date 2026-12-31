import type { ResponsiveValue, SamblElementProps } from '../../system';

export interface IconOwnProps {
  /** Width and height of the graphic. Standalone icons default to 1em. Icon parts use their recipe dimensions when available. */
  size?: ResponsiveValue<number | string>;
  /** Accessible name; decorative icons are hidden from assistive technology by default. */
  title?: string;
}

export type IconProps = Omit<SamblElementProps<'svg'>, keyof IconOwnProps> & IconOwnProps;
