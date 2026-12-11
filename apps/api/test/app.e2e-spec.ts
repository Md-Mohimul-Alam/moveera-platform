import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, NotFoundException } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppModule } from './../src/app.module';
import { ShipmentsService } from './../src/modules/shipments/shipments.service';

describe('Public shipment tracking (e2e)', () => {
  let app: INestApplication<App>;

  const mockShipmentsService = {
    trackPublic: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ShipmentsService)
      .useValue(mockShipmentsService)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns customer-safe shipment tracking information', async () => {
    const shipment = {
      trackingNumber: 'MV-2026-0001',
      status: 'IN_TRANSIT',
      origin: {
        name: 'Guangzhou Warehouse',
        code: 'CAN',
        city: 'Guangzhou',
      },
      destination: {
        name: 'Dhaka Branch',
        code: 'DAC',
        city: 'Dhaka',
      },
      createdAt: new Date('2026-12-01T10:00:00.000Z'),
      updatedAt: new Date('2026-12-02T10:00:00.000Z'),
      statusHistory: [],
    };

    mockShipmentsService.trackPublic.mockResolvedValue(shipment);

    await request(app.getHttpServer())
      .get('/shipments/track/MV-2026-0001')
      .expect(200)
      .expect({
        success: true,
        data: {
          ...shipment,
          createdAt: shipment.createdAt.toISOString(),
          updatedAt: shipment.updatedAt.toISOString(),
        },
      });

    expect(mockShipmentsService.trackPublic).toHaveBeenCalledWith(
      'MV-2026-0001',
    );
  });

  it('returns 404 when a tracking number does not exist', async () => {
    mockShipmentsService.trackPublic.mockRejectedValue(
      new NotFoundException('Shipment not found'),
    );

    await request(app.getHttpServer())
      .get('/shipments/track/INVALID-TRACKING')
      .expect(404);

    expect(mockShipmentsService.trackPublic).toHaveBeenCalledWith(
      'INVALID-TRACKING',
    );
  });
});
