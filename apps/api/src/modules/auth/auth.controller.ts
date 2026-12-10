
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

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AuthGuard } from './guards/auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  // Login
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
      throw new UnauthorizedException('Invalid email or password');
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

    // Attach authenticated user to the new session.
    request.session.userId = user.id;

    return {
      success: true,
      message: 'Login successful',
      data: { user },
    };
  }

  // Current authenticated user
  @UseGuards(AuthGuard)
  @Get('me')
  async getCurrentUser(@Req() request: Request) {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('Not authenticated');
    }

    const user = await this.authService.getCurrentUser(userId);

    if (!user) {
      request.session.destroy(() => undefined);
      throw new UnauthorizedException(
        'User session is no longer valid',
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
    await new Promise<void>((resolve, reject) => {
      request.session.destroy((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });

    response.clearCookie('moveera.sid', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });

    return {
      success: true,
      message: 'Logout successful',
    };
  }
}
