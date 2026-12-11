import 'reflect-metadata';

import { ShipmentsController } from './shipments.controller';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';

describe('ShipmentsController permissions', () => {
  it('allows only Admin/Owner and Branch Manager to create shipments', () => {
    const createHandler = ShipmentsController.prototype.create;

    const allowedRoles = Reflect.getMetadata(
      ROLES_KEY,
      createHandler,
    );

    expect(allowedRoles).toEqual([
      'ADMIN_OWNER',
      'BRANCH_MANAGER',
    ]);
  });

  it('retains all three roles for other shipment endpoints', () => {
    const controllerRoles = Reflect.getMetadata(
      ROLES_KEY,
      ShipmentsController,
    );

    expect(controllerRoles).toEqual([
      'ADMIN_OWNER',
      'BRANCH_MANAGER',
      'STAFF',
    ]);
  });
});
