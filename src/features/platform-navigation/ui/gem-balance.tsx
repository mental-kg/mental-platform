import gem from './gem.svg';

export function GemBalance() {
  return (
    <span
      className="platform-gem-balance"
      role="img"
      aria-label="Гемы: 554. Демонстрационный макет"
    >
      <img src={gem} width={23} height={28} alt="" />
      <span aria-hidden="true">554</span>
    </span>
  );
}
