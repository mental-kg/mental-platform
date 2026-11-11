/** A bounded diagram of equal groups; business examples live in the consuming page. */
export function EqualGroups({
  groups,
  selected,
  perGroup,
  label,
}: {
  groups: number;
  selected: number;
  perGroup: number;
  label: string;
}) {
  if (
    !Number.isInteger(groups) ||
    groups < 1 ||
    groups > 10 ||
    !Number.isInteger(perGroup) ||
    perGroup < 1 ||
    perGroup > 20 ||
    selected < 0 ||
    selected > groups
  )
    return null;
  return (
    <figure className="math-groups" role="img" aria-label={label}>
      <div className="math-groups__row" aria-hidden="true">
        {Array.from({ length: groups }, (_, index) => (
          <div
            className="math-groups__group"
            data-selected={index < selected}
            key={index}
          >
            <div className="math-groups__dots">
              {Array.from({ length: perGroup }, (_, dot) => (
                <span key={dot} />
              ))}
            </div>
            <span className="math-groups__count">{perGroup}</span>
          </div>
        ))}
      </div>
      <figcaption aria-hidden="true">{label}</figcaption>
    </figure>
  );
}
