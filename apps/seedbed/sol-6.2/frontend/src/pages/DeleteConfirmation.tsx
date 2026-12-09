import { Trash2 } from "lucide-react";
import { Panel } from "../ui/Panel";

export function DeleteConfirmation({
  working,
  onDelete,
  onCancel,
}: {
  working: boolean;
  onDelete: () => void;
  onCancel: () => void;
}) {
  return (
    <Panel title="Delete monitor?" icon={<Trash2 size={19} />}>
      <div className="confirm">
        <p>This permanently deletes the monitor and its check and incident history.</p>
        <div className="actions">
          <button className="button destructive" disabled={working} onClick={onDelete}>
            Delete monitor
          </button>
          <button className="button" disabled={working} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </Panel>
  );
}
