import { expect, it } from 'vitest';
import { Snackbar, Toast } from '../../index';

it('keeps icon choice external and toast layout private', () => {
  expect(Object.keys(Toast)).toEqual(['Root', 'Label', 'Icon']);
  expect(Snackbar).toHaveProperty('Description');
  expect(Snackbar).toHaveProperty('ActionTrigger');
  expect(Snackbar).toHaveProperty('CloseTrigger');
  expect(Snackbar).not.toHaveProperty('RichIcon');
});
