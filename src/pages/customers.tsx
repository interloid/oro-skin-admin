import { SearchIcon, UsersIcon } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCustomers } from '@/hooks/use-customers';
import { formatNumber } from '@/lib/format';
import { customerName, filterCustomers } from '@/lib/orders';

const COLUMNS = ['Name', 'Email', 'Phone', 'Rewards tier', 'Points', 'Member since'];

export function CustomersPage() {
  const customers = useCustomers();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const setSearch = (value: string) => setParams(value ? { q: value } : {}, { replace: true });

  const rows = useMemo(() => filterCustomers(customers.data ?? [], search), [customers.data, search]);

  return (
    <>
      <PageHeader title="Customers" description="Every customer profile, newest first." />
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="w-full max-w-xs bg-card">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search customers"
            placeholder="Name, email, phone or tier"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
        {customers.data && (
          <p className="ml-auto text-sm text-muted-foreground" role="status">
            {rows.length === customers.data.length
              ? `${customers.data.length} customers`
              : `${rows.length} of ${customers.data.length} customers`}
          </p>
        )}
      </div>

      {customers.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : customers.isError ? (
        <ErrorState
          title="Could not load the customers"
          error={customers.error}
          onRetry={() => void customers.refetch()}
        />
      ) : customers.data.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No customers yet"
          description="A customer appears here after signing up in the shop."
        />
      ) : rows.length === 0 ? (
        <EmptyState icon={SearchIcon} title="No customers match" description="Try another search.">
          <Button variant="outline" size="sm" onClick={() => setSearch('')}>
            Clear search
          </Button>
        </EmptyState>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <caption className="sr-only">Customers</caption>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableHead key={column} className={column === 'Points' ? 'text-right' : undefined}>
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell>
                    <Link
                      to={`/customers/${customer.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {customerName(customer) || `Customer ${customer.id}`}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{customer.email}</TableCell>
                  <TableCell className="text-muted-foreground">{customer.phone}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{customer.rewards.tier}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(customer.rewards.points)}
                  </TableCell>
                  <TableCell className="tabular-nums">{customer.memberSince}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
