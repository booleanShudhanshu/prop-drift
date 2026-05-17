import React, { useState } from "react";
import { Avatar } from "./components/Avatar";
import { Badge } from "./components/Badge";
import { Button } from "./components/Button";
import { DataTable } from "./components/DataTable";
import { Modal } from "./components/Modal";
import { Tooltip } from "./components/Tooltip";

const ROWS = [
  { name: "Alice", role: "Admin" },
  { name: "Bob", role: "Viewer" },
];
const tableProps = { rows: ROWS, columns: ["name", "role"] };

export default function App() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      {/* Button — loadingText and iconRight never passed */}
      <Button label="Save" onClick={() => {}} />
      <Button label="Delete" onClick={() => {}} disabled />

      {/* Modal — onBackdropClick and closeOnEsc never passed */}
      <Modal title="Confirm" isOpen={open} onClose={() => setOpen(false)}>
        <p>Are you sure?</p>
      </Modal>

      {/* Badge — all props used across call sites */}
      <Badge text="New" color="green" />
      <Badge text="Error" color="red" size="lg" />

      {/* Avatar — fallbackText never passed */}
      <Avatar src="/alice.png" alt="Alice" size={32} />
      <Avatar src="/bob.png" alt="Bob" />

      {/* DataTable — spread props used, will be skipped by prop-drift */}
      <DataTable {...tableProps} />

      {/* Tooltip — delay never passed */}
      <Tooltip content="More info" placement="bottom">
        <span>Hover me</span>
      </Tooltip>
    </div>
  );
}
