import type { ReactNode } from "react";

type EmptyProps = { children: ReactNode };

export function Empty({ children }: EmptyProps): React.JSX.Element {
  return <div className="empty">{children}</div>;
}
