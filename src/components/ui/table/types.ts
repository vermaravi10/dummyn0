import { ReactNode } from 'react'

export interface TableColumn<T = any> {
  key: string
  label: ReactNode
  width?: string
  align?: 'left' | 'center' | 'right'
  render?: (row: T) => ReactNode
}

export interface TableProps<T = any> {
  columns: TableColumn<T>[]
  rows: T[]
  rowKey?: keyof T
  loading?: boolean
  emptyText?: string
  tableClassName?: string
  wrapperClassName?: string
  rowClassName?: string | ((row: T) => string)
}
