import { INestApplication, InternalServerErrorException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { ThrottlerModule } from "@nestjs/throttler";
import request from "supertest";
import type { Request, Response } from "express";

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


describe("AuthController session persistence", () => {
  const authenticatedUser = {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    role: "STAFF",
  };

  let validateUser: jest.Mock;
  let controller: AuthController;

  beforeEach(() => {
    validateUser = jest.fn().mockResolvedValue(authenticatedUser);
    controller = new AuthController({
      validateUser,
    } as unknown as AuthService);
  });

  it("saves the regenerated session before returning login success", async () => {
    const session = {
      userId: undefined as string | undefined,
      regenerate: jest.fn((callback: (error?: Error | null) => void) =>
        callback(null),
      ),
      save: jest.fn((callback: (error?: Error | null) => void) => {
        expect(session.userId).toBe(authenticatedUser.id);
        callback(null);
      }),
    };

    const request = { session } as unknown as Request;

    const result = await controller.login(
      {
        email: "test@example.com",
        password: "CorrectPassword123",
      },
      request,
    );

    expect(session.regenerate).toHaveBeenCalledTimes(1);
    expect(session.save).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      success: true,
      message: "Login successful",
      data: { user: authenticatedUser },
    });
  });

  it("does not report login success when session persistence fails", async () => {
    const session = {
      userId: undefined as string | undefined,
      regenerate: jest.fn((callback: (error?: Error | null) => void) =>
        callback(null),
      ),
      save: jest.fn((callback: (error?: Error | null) => void) =>
        callback(new Error("Session store unavailable")),
      ),
    };

    const request = { session } as unknown as Request;

    await expect(
      controller.login(
        {
          email: "test@example.com",
          password: "CorrectPassword123",
        },
        request,
      ),
    ).rejects.toThrow(InternalServerErrorException);

    expect(session.save).toHaveBeenCalledTimes(1);
  });
});


describe("AuthController session cleanup", () => {
  let controller: AuthController;
  let getCurrentUser: jest.Mock;

  const makeRequest = () => {
    const session = {
      userId: "user-123",
      destroy: jest.fn((callback: (error?: Error | null) => void) =>
        callback(null),
      ),
    };

    const response = {
      clearCookie: jest.fn(),
    };

    return {
      session,
      response,
      request: { session } as unknown as Request,
      responseObject: response as unknown as Response,
    };
  };

  beforeEach(() => {
    getCurrentUser = jest.fn();
    controller = new AuthController({
      getCurrentUser,
    } as unknown as AuthService);
  });

  it("destroys an invalid user session and clears its cookie", async () => {
    getCurrentUser.mockResolvedValue(null);
    const { session, request, response, responseObject } = makeRequest();

    await expect(
      controller.getCurrentUser(request, responseObject),
    ).rejects.toThrow("User session is no longer valid");

    expect(session.destroy).toHaveBeenCalledTimes(1);
    expect(response.clearCookie).toHaveBeenCalledWith(
      "moveera.sid",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
      }),
    );
  });

  it("reports a server error if invalid session destruction fails", async () => {
    getCurrentUser.mockResolvedValue(null);
    const { session, request, response, responseObject } = makeRequest();

    session.destroy.mockImplementation((callback) =>
      callback(new Error("Session store unavailable")),
    );

    await expect(
      controller.getCurrentUser(request, responseObject),
    ).rejects.toThrow(InternalServerErrorException);

    expect(response.clearCookie).toHaveBeenCalledWith(
      "moveera.sid",
      expect.any(Object),
    );
  });

  it("destroys the session and clears the cookie on logout", async () => {
    const { session, request, response, responseObject } = makeRequest();

    const result = await controller.logout(request, responseObject);

    expect(session.destroy).toHaveBeenCalledTimes(1);
    expect(response.clearCookie).toHaveBeenCalledWith(
      "moveera.sid",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
      }),
    );
    expect(result).toEqual({
      success: true,
      message: "Logout successful",
    });
  });

  it("clears the cookie even if logout session destruction fails", async () => {
    const { session, request, response, responseObject } = makeRequest();

    session.destroy.mockImplementation((callback) =>
      callback(new Error("Session store unavailable")),
    );

    await expect(
      controller.logout(request, responseObject),
    ).rejects.toThrow(InternalServerErrorException);

    expect(response.clearCookie).toHaveBeenCalledWith(
      "moveera.sid",
      expect.any(Object),
    );
  });
});
