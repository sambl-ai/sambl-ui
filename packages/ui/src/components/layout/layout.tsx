import { createSamblElement } from '../../system';

export const Box = createSamblElement('div');
export const Flex = createSamblElement('div', { display: 'flex' });
export const VStack = createSamblElement('div', { display: 'flex', flexDirection: 'column' });
export const HStack = createSamblElement('div', { display: 'flex', flexDirection: 'row' });
