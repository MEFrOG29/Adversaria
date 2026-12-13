import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    let user;
    try {
      user = await this.usersService.findByIdentifier(dto.identifier);
    } catch {
      throw new UnauthorizedException('Неверный логин/email или пароль');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Неверный логин/email или пароль');
    }

    const payload = { sub: user.id, login: user.login, email: user.email };

    return {
      accessToken: await this.jwtService.signAsync(payload),
    };
  }
}
