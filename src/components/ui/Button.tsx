import type { ButtonHTMLAttributes } from 'react';
import { buttonStyles, type ButtonSize, type ButtonVariant } from './buttonStyles';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export default function Button({
  variant = 'dark',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}: Props) {
  return <button type={type} className={`${buttonStyles(variant, size)} ${className}`} {...props} />;
}
