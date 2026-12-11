
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AuthGuard } from './guards/auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  // Login
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
    @Req() request: Request,
  ) {
    const user = await this.authService.validateUser(
      loginDto.email,
      loginDto.password,
    );

    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }

    // Regenerate session ID after successful authentication.
    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    }).catch(() => {
      throw new InternalServerErrorException(
        'Unable to create a secure session',
      );
    });

    // Attach authenticated user to the regenerated session.
    request.session.userId = user.id;

    // Persist the session before sending a successful login response.
    await new Promise<void>((resolve, reject) => {
      request.session.save((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    }).catch(() => {
      throw new InternalServerErrorException(
        "Unable to save the secure session",
      );
    });

    return {
      success: true,
      message: 'Login successful',
      data: { user },
    };
  }

  // Current authenticated user
  @UseGuards(AuthGuard)
  @Get('me')
  async getCurrentUser(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Not authenticated');
    }

    const user = await this.authService.getCurrentUser(userId);

    if (!user) {
      const destroyError = await new Promise<Error | null>((resolve) => {
        request.session.destroy((error) => {
          resolve(error ?? null);
        });
      });

      response.clearCookie("moveera.sid", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });

      if (destroyError) {
        throw new InternalServerErrorException(
          "Unable to invalidate the expired session",
        );
      }

      throw new UnauthorizedException(
        "User session is no longer valid",
      );
    }

    return {
      success: true,
      data: { user },
    };
  }

  // Logout
  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const destroyError = await new Promise<Error | null>((resolve) => {
      request.session.destroy((error) => {
        resolve(error ?? null);
      });
    });

    response.clearCookie("moveera.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    if (destroyError) {
      throw new InternalServerErrorException(
        "Unable to end the server session",
      );
    }

    return {
      success: true,
      message: 'Logout successful',
    };
  }
}
