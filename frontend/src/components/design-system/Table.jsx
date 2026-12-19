import GlassCard from './GlassCard.jsx';

export default function Table({ columns, rows, caption, empty, className = '' }) {
  if (!rows.length) return <GlassCard className={`p-6 text-muted ${className}`}>{empty}</GlassCard>;

  const renderCell = (column, row) => (column.render ? column.render(row) : row[column.key]);

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="space-y-3 md:hidden">
        {rows.map((row, rowIndex) => (
          <GlassCard key={row.id || rowIndex} className="divide-y divide-line/60 px-4 py-2">
            {columns.map((column) => (
              <dl key={column.key} className="flex items-start justify-between gap-4 py-3">
                <dt className="label mb-0 shrink-0">{column.header}</dt>
                <dd className="numeric min-w-0 text-right">{renderCell(column, row)}</dd>
              </dl>
            ))}
          </GlassCard>
        ))}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full border-separate border-spacing-0">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className="border-b border-line px-4 py-3 text-left font-ui text-label font-semibold uppercase tracking-label text-muted"
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id || rowIndex}>
                {columns.map((column) => (
                  <td key={column.key} className="border-b border-line/60 px-4 py-4 align-top">
                    {renderCell(column, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
