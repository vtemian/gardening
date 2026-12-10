import type { ComponentProps } from "react";

type TextInputProps = ComponentProps<"input">;

export function TextInput(props: TextInputProps): React.JSX.Element {
  return <input {...props} />;
}
