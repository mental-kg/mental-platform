import type { ComponentProps } from 'react';

export type GameButtonVariant =
  'primary' | 'secondary' | 'success' | 'danger' | 'attention' | 'ghost';

type GameButtonProps = ComponentProps<'button'> & {
  variant?: GameButtonVariant;
  wide?: boolean;
};

/**
 * Приподнятая кнопка игрового слоя: нижняя кромка 4px, при нажатии кнопка опускается.
 * Только для урока, пути и экранов наград (scoped-исключение из плоской системы).
 */
export function GameButton({
  variant = 'primary',
  wide = false,
  className,
  type = 'button',
  ...props
}: GameButtonProps) {
  return (
    <button
      type={type}
      className={[
        'g-button',
        `g-button--${variant}`,
        wide && 'g-button--wide',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
