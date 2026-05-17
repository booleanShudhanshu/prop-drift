import React from 'react';

// SCENARIO: component with spread props — prop-drift should SKIP this component

interface DataTableProps {
  rows: object[];
  columns: string[];
  sortable?: boolean;
  onRowClick?: (row: object) => void;
}

export function DataTable({ rows, columns, sortable, onRowClick }: DataTableProps) {
  return (
    <table>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} onClick={() => onRowClick?.(row)}>
            {columns.map((col) => <td key={col}>{String((row as any)[col])}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
