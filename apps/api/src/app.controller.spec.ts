
import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('adminTest', () => {
    it('should return the Admin / Owner access message', () => {
      expect(appController.adminTest()).toEqual({
        success: true,
        message: 'Admin / Owner access granted',
      });
    });
  });
});
