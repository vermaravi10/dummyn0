import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '../table'

import { TableProps } from './types'
import { cn } from "@/lib/utils";

export default function UiTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyText = 'No data available',
  tableClassName,
  wrapperClassName,
  rowClassName,
}: TableProps<T>) {
  const getRowClassName = (row: T) => {
    if (!rowClassName) return undefined;
    return typeof rowClassName === "function" ? rowClassName(row) : rowClassName;
  };

  return (
    <div className={cn("w-full overflow-x-auto", wrapperClassName)}>
      <Table className={tableClassName}>
        <TableHeader>
          <TableRow>
            {columns.map(col => (
              <TableHead
                key={col.key}
                style={{ width: col.width }}
                className={
                  col.align === 'center'
                    ? 'text-center'
                    : col.align === 'right'
                      ? 'text-right'
                      : 'text-left'
                }
              >
                {col.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-10 text-center">
                Loading...
              </TableCell>
            </TableRow>
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="py-10 text-center">
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <TableRow
                key={rowKey && row[rowKey] != null ? String(row[rowKey]) : index}
                className={getRowClassName(row)}
              >
                {columns.map(col => (
                  <TableCell
                    key={col.key}
                    className={
                      col.align === 'center'
                        ? 'text-center'
                        : col.align === 'right'
                          ? 'text-right'
                          : 'text-left'
                    }
                  >
                    {col.render
                      ? col.render(row)
                      : (row as any)[col.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
