import { INestApplication } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { ThrottlerModule } from "@nestjs/throttler";
import request from "supertest";

import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

describe("AuthController login rate limit", () => {
  let app: INestApplication;

  const authService = {
    validateUser: jest.fn(),
    getCurrentUser: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          {
            ttl: 15 * 60 * 1000,
            limit: 5,
          },
        ]),
      ],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    authService.validateUser.mockResolvedValue(null);
  });

  afterAll(async () => {
    await app.close();
  });

  it("allows five login attempts and blocks the sixth with HTTP 429", async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await request(app.getHttpServer())
        .post("/auth/login")
        .send({
          email: "test@example.com",
          password: "WrongPassword123",
        })
        .expect(401);
    }

    await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "test@example.com",
        password: "WrongPassword123",
      })
      .expect(429);

    expect(authService.validateUser).toHaveBeenCalledTimes(5);
  });
});
