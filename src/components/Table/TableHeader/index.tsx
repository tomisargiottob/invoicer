import { ReactNode } from 'react';
import './index.css';

interface ITableHeader {
  children?: ReactNode;
  width?: string | number;
  minWidth?: string | number;
  textAlign?: 'center' | 'right' | 'left';
}

const TableHeader = ({ children, width, minWidth, textAlign = 'left' }: ITableHeader) => {
  return (
    <th className="table-header-title" style={{ width, minWidth, textAlign }}>
      {children}
    </th>
  );
};

export default TableHeader;
