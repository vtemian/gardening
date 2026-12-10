import type { ReactElement } from "react";

type TextFieldProps = {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  type?: "text" | "url";
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
};

export function TextField({
  label,
  value,
  onValueChange,
  type,
  placeholder,
  required,
  maxLength,
}: TextFieldProps): ReactElement {
  return (
    <label>
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
      />
    </label>
  );
}
