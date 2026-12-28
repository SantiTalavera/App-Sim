type Props = {
  name: string;
  label: string;
  showLabel?: boolean;
  value: string;
  options: [value: string, text: string][];
  className?: string;
  change: (value: string) => void;
};

/** Radios nativos con aspecto de botones: un toque, sin desplegable. */
export function Choices({
  name,
  label,
  showLabel,
  value,
  options,
  className = "",
  change,
}: Props) {
  return (
    <div
      className={"choices " + className}
      role="radiogroup"
      aria-label={label}
    >
      {showLabel && <span className="caption">{label}</span>}
      {options.map(([v, text]) => (
        <label key={v}>
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => change(v)}
          />
          <span>{text}</span>
        </label>
      ))}
    </div>
  );
}
