import { SetMetadata } from '@nestjs/common';

export const STORE_PERMISSIONS_KEY = 'cartiva:store-permissions';

export type StorePermission =
  | 'store.manage'
  | 'products.view'
  | 'products.manage'
  | 'orders.view'
  | 'orders.manage'
  | 'reports.view'
  | 'staff.view'
  | 'staff.manage';

export const RequireStorePermissions = (...permissions: StorePermission[]) =>
  SetMetadata(STORE_PERMISSIONS_KEY, permissions);
