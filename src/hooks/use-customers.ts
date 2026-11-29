import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/customers`: every customer. The API has no route that changes a customer. */
export function useCustomers() {
  return useQuery({
    queryKey: queryKeys.customerList,
    queryFn: ({ signal }) => api.admin.customers(signal),
  });
}

/** `GET /admin/customers/:id`. Off while the id is not a number. */
export function useCustomer(id: number | null) {
  return useQuery({
    queryKey: queryKeys.customer(id ?? 0),
    queryFn: ({ signal }) => api.admin.customer(id ?? 0, signal),
    enabled: id !== null,
  });
}

/** `GET /admin/customers/:id/orders`: every order of the customer, newest first */
export function useCustomerOrders(id: number) {
  return useQuery({
    queryKey: queryKeys.customerOrders(id),
    queryFn: ({ signal }) => api.admin.customerOrders(id, signal),
  });
}

/** `GET /admin/customers/:id/addresses` */
export function useCustomerAddresses(id: number) {
  return useQuery({
    queryKey: queryKeys.customerAddresses(id),
    queryFn: ({ signal }) => api.admin.customerAddresses(id, signal),
  });
}
