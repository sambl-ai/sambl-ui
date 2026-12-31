import type { ReactNode } from 'react';
import type { ControlDefaults } from '../../system/field-control';
import type { FieldRootProps } from '../../system/field-root';
import type { FieldSupportingContext } from '../../system/field-value-context';

export type { FieldClearTriggerProps } from '../../system/field-clear-trigger';
export type { FieldRootProps, FieldSupportingContext };
export type FieldSupportingChildren = ReactNode | ((context: FieldSupportingContext) => ReactNode);

export type FieldControlProps = ControlDefaults &
  Pick<FieldRootProps, 'disabled' | 'required' | 'readOnly' | 'invalid' | 'size'> & {
    children: ReactNode;
  };
