import { UserCogIcon } from 'lucide-react';
import { Link } from 'react-router';
import { None } from '@/components/detail-list';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUsers } from '@/hooks/use-users';
import { formatDateTime } from '@/lib/format';

const COLUMNS = ['Email', 'Name', 'Role', 'Active sessions', 'Created'];

export function UsersPage() {
  const users = useUsers();
  return (
    <>
      <PageHeader
        title="Users"
        description="Every sign-in account, newest first. There is exactly one admin."
      />
      {users.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : users.isError ? (
        <ErrorState
          title="Could not load the users"
          error={users.error}
          onRetry={() => void users.refetch()}
        />
      ) : users.data.length === 0 ? (
        <EmptyState
          icon={UserCogIcon}
          title="No accounts"
          description="The API answered an empty list of accounts."
        />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <caption className="sr-only">Accounts</caption>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableHead key={column} className={column === 'Active sessions' ? 'text-right' : undefined}>
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.data.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.email}</TableCell>
                  <TableCell>
                    {user.customerId !== null ? (
                      <Link
                        to={`/customers/${user.customerId}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {user.name || `Customer ${user.customerId}`}
                      </Link>
                    ) : (
                      user.name || <None />
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                      {user.role === 'admin' ? 'Admin' : 'Customer'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{user.activeSessions}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDateTime(user.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
