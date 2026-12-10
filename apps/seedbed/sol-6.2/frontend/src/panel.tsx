import type { ReactNode } from "react";

type PanelProps = {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
};

export function Panel({ title, icon, children, aside }: PanelProps): React.JSX.Element {
  return (
    <section className="panel">
      <header className="panel-heading">
        <h2>
          {icon}
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
