import type { ComponentProps } from "react";

type SelectInputProps = ComponentProps<"select">;

export function SelectInput(props: SelectInputProps): React.JSX.Element {
  return <select {...props} />;
}
