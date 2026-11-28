import React from 'react';
import { ChoiceCard, type ChoiceCardProps, type ChoiceCardState } from '../card/ChoiceCard';

export type ChoiceState = ChoiceCardState;
export type ChoiceButtonProps = ChoiceCardProps;

export const ChoiceButton: React.FC<ChoiceButtonProps> = (props) => {
  return <ChoiceCard {...props} />;
};
