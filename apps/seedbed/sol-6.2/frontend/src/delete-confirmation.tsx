import { Trash2 } from "lucide-react";
import { Panel } from "./panel";

type DeleteConfirmationProps = { isWorking: boolean; onDelete: () => void; onCancel: () => void };

export function DeleteConfirmation({
  isWorking,
  onDelete,
  onCancel,
}: DeleteConfirmationProps): React.JSX.Element {
  return (
    <Panel title="Delete monitor?" icon={<Trash2 size={19} />}>
      <div className="confirm">
        <p>This permanently deletes the monitor and its check and incident history.</p>
        <div className="actions">
          <button className="button destructive" disabled={isWorking} onClick={onDelete}>
            Delete monitor
          </button>
          <button className="button" disabled={isWorking} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </Panel>
  );
}
