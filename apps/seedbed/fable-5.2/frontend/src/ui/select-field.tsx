import type { ChangeEvent, ReactElement } from "react";

type SelectOption<TValue> = {
  value: TValue;
  label: string;
};

type SelectFieldProps<TValue> = {
  label: string;
  value: TValue;
  options: Array<SelectOption<TValue>>;
  onValueChange: (value: TValue) => void;
};

export function SelectField<TValue extends string | number>({
  label,
  value,
  options,
  onValueChange,
}: SelectFieldProps<TValue>): ReactElement {
  function handleChange(event: ChangeEvent<HTMLSelectElement>): void {
    const chosen = options.find((option) => String(option.value) === event.target.value);

    if (chosen) {
      onValueChange(chosen.value);
    }
  }

  return (
    <label>
      {label}
      <select value={value} onChange={handleChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
