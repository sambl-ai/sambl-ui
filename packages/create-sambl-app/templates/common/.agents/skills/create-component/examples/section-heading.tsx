import { Flex } from '@sambl/ui';
import type { ReactNode } from 'react';

export interface SectionHeadingProps {
  title: string;
  action?: ReactNode;
}

export function SectionHeading({ title, action }: SectionHeadingProps) {
  return (
    <Flex alignItems="center" justifyContent="space-between">
      <h2>{title}</h2>
      {action}
    </Flex>
  );
}
